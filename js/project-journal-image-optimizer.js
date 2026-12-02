(function(root, factory){
	var api = factory(root);
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADProjectJournalImageOptimizer = api; }
}(typeof window !== "undefined" ? window : this, function(root){
	"use strict";

	var DEFAULT_OPTIONS = {
		maxLongSide: 1600,
		maxPixels: 2500000,
		primaryMimeType: "image/webp",
		initialQuality: 0.82,
		qualitySteps: [0.82, 0.72, 0.62, 0.52],
		dimensionScales: [1, 0.85, 0.7, 0.55, 0.4],
		minLongSide: 320,
		targetDataUrlBytes: 400 * 1024,
		hardDataUrlBytes: 1024 * 1024,
		maxSourceBytes: 20 * 1024 * 1024,
		maxDecodedPixels: 25000000
	};

	function ImageOptimizationError(code, message, details){
		this.name = "ImageOptimizationError";
		this.code = code;
		this.message = message;
		this.details = details || null;
		if(Error.captureStackTrace){ Error.captureStackTrace(this, ImageOptimizationError); }
	}
	ImageOptimizationError.prototype = Object.create(Error.prototype);
	ImageOptimizationError.prototype.constructor = ImageOptimizationError;

	function mergeOptions(options){
		var merged = {};
		Object.keys(DEFAULT_OPTIONS).forEach(function(key){
			merged[key] = Array.isArray(DEFAULT_OPTIONS[key]) ? DEFAULT_OPTIONS[key].slice() : DEFAULT_OPTIONS[key];
		});
		Object.keys(options || {}).forEach(function(key){
			merged[key] = Array.isArray(options[key]) ? options[key].slice() : options[key];
		});
		return merged;
	}

	function utf8Bytes(value){
		if(typeof TextEncoder !== "undefined"){ return new TextEncoder().encode(String(value)).length; }
		return unescape(encodeURIComponent(String(value))).length;
	}

	function normalizeMimeType(value){
		return String(value || "").split(";", 1)[0].trim().toLowerCase();
	}

	function dataUrlMimeType(dataUrl){
		var match = /^data:([^;,]+)[;,]/i.exec(String(dataUrl || ""));
		return match ? normalizeMimeType(match[1]) : "";
	}

	function calculateDimensions(width, height, options){
		options = mergeOptions(options);
		width = Number(width);
		height = Number(height);
		if(!isFinite(width) || !isFinite(height) || width <= 0 || height <= 0){
			throw new ImageOptimizationError("INVALID_DIMENSIONS", "Dimensioni immagine non valide.");
		}
		var longSideScale = options.maxLongSide / Math.max(width, height);
		var pixelScale = Math.sqrt(options.maxPixels / (width * height));
		var scale = Math.min(1, longSideScale, pixelScale);
		return {
			width: Math.max(1, Math.floor(width * scale)),
			height: Math.max(1, Math.floor(height * scale)),
			scale: scale
		};
	}

	function buildDimensionSteps(baseDimensions, options){
		options = mergeOptions(options);
		var baseLongSide = Math.max(baseDimensions.width, baseDimensions.height);
		var minimumScale = baseLongSide > options.minLongSide ? options.minLongSide / baseLongSide : 1;
		var seen = {};
		return options.dimensionScales.map(function(candidate){
			var scale = Math.max(minimumScale, Math.min(1, Number(candidate) || 0));
			return {
				width: Math.max(1, Math.floor(baseDimensions.width * scale)),
				height: Math.max(1, Math.floor(baseDimensions.height * scale)),
				scale: scale
			};
		}).filter(function(dimensions){
			var key = dimensions.width + "x" + dimensions.height;
			if(seen[key]){ return false; }
			seen[key] = true;
			return true;
		});
	}

	function buildAttemptPlan(baseDimensions, mimeType, options){
		options = mergeOptions(options);
		var lossy = mimeType === "image/webp" || mimeType === "image/jpeg";
		var qualities = lossy ? options.qualitySteps.filter(function(value, index, values){
			return typeof value === "number" && value >= 0 && value <= 1 && values.indexOf(value) === index;
		}) : [null];
		if(lossy && !qualities.length){ qualities = [options.initialQuality]; }
		var attempts = [];
		buildDimensionSteps(baseDimensions, options).forEach(function(dimensions){
			qualities.forEach(function(quality){
				attempts.push({ mimeType: mimeType, quality: quality, width: dimensions.width, height: dimensions.height });
			});
		});
		return attempts;
	}

	function fallbackMimeType(hasAlpha){ return hasAlpha ? "image/png" : "image/jpeg"; }

	function finalizeResult(optimized, metadata){
		metadata = metadata || {};
		var source = metadata.source || "upload";
		if(source !== "upload" && source !== "canvas-capture"){
			throw new ImageOptimizationError("INVALID_SOURCE_KIND", "Origine immagine non supportata.");
		}
		return {
			dataUrl: optimized.dataUrl,
			mimeType: optimized.mimeType,
			sizeBytes: optimized.sizeBytes,
			width: optimized.width,
			height: optimized.height,
			source: source,
			originalName: String(metadata.originalName || "").trim()
		};
	}

	function normalizeEncoded(encoded){
		var dataUrl = encoded && encoded.dataUrl;
		var mimeType = normalizeMimeType(encoded && encoded.mimeType);
		var dataUrlType = dataUrlMimeType(dataUrl);
		if(!dataUrl || !mimeType || mimeType !== dataUrlType){
			throw new ImageOptimizationError("ENCODE_MIME_MISMATCH", "Il formato prodotto dal browser non è verificabile.", {
				blobMimeType: mimeType,
				dataUrlMimeType: dataUrlType
			});
		}
		return { dataUrl: dataUrl, mimeType: mimeType, sizeBytes: utf8Bytes(dataUrl) };
	}

	async function executePlan(encode, plan, requiredMimeType, hardCap){
		var last = null;
		for(var index = 0; index < plan.length; index += 1){
			var attempt = plan[index];
			var encoded = normalizeEncoded(await encode(attempt));
			last = { encoded: encoded, attempt: attempt };
			if(encoded.mimeType !== requiredMimeType){
				return { mismatch: true, actualMimeType: encoded.mimeType, last: last };
			}
			if(encoded.sizeBytes <= hardCap){ return { mismatch: false, last: last }; }
		}
		return { mismatch: false, last: last, exhausted: true };
	}

	async function optimizeWithEncoder(configuration){
		var options = mergeOptions(configuration && configuration.options);
		var baseDimensions = configuration && configuration.dimensions;
		var hasAlpha = !!(configuration && configuration.hasAlpha);
		var encode = configuration && configuration.encode;
		if(typeof encode !== "function"){ throw new ImageOptimizationError("ENCODER_UNAVAILABLE", "Encoder immagine non disponibile."); }

		var primaryPlan = buildAttemptPlan(baseDimensions, options.primaryMimeType, options);
		var primaryResult = await executePlan(encode, primaryPlan, options.primaryMimeType, options.hardDataUrlBytes);
		var finalResult = primaryResult;
		if(primaryResult.mismatch){
			var fallback = fallbackMimeType(hasAlpha);
			finalResult = await executePlan(encode, buildAttemptPlan(baseDimensions, fallback, options), fallback, options.hardDataUrlBytes);
		}
		if(finalResult.mismatch){
			throw new ImageOptimizationError("ENCODE_MIME_MISMATCH", "Il browser non ha prodotto un formato immagine supportato.", {
				actualMimeType: finalResult.actualMimeType
			});
		}
		if(!finalResult.last || finalResult.exhausted){
			throw new ImageOptimizationError("RESULT_TOO_LARGE", "L'immagine ottimizzata supera il limite consentito.", {
				hardDataUrlBytes: options.hardDataUrlBytes,
				actualBytes: finalResult.last && finalResult.last.encoded.sizeBytes
			});
		}
		return {
			dataUrl: finalResult.last.encoded.dataUrl,
			mimeType: finalResult.last.encoded.mimeType,
			sizeBytes: finalResult.last.encoded.sizeBytes,
			width: finalResult.last.attempt.width,
			height: finalResult.last.attempt.height
		};
	}

	function canvasToEncoded(canvas, mimeType, quality){
		return new Promise(function(resolve, reject){
			canvas.toBlob(function(blob){
				if(!blob){ reject(new ImageOptimizationError("ENCODE_FAILED", "Il browser non riesce a codificare l'immagine.")); return; }
				var reader = new FileReader();
				reader.onload = function(){ resolve({ dataUrl: reader.result, mimeType: blob.type }); };
				reader.onerror = function(){ reject(new ImageOptimizationError("ENCODE_FAILED", "Impossibile leggere l'immagine ottimizzata.")); };
				reader.readAsDataURL(blob);
			}, mimeType, quality === null ? undefined : quality);
		});
	}

	function decodeWithImageElement(blob){
		return new Promise(function(resolve, reject){
			if(!root || !root.URL || typeof root.Image !== "function"){
				reject(new ImageOptimizationError("DECODE_UNAVAILABLE", "Decodifica immagine non disponibile."));
				return;
			}
			var url = root.URL.createObjectURL(blob);
			var image = new root.Image();
			image.onload = function(){
				root.URL.revokeObjectURL(url);
				resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, close: function(){} });
			};
			image.onerror = function(){
				root.URL.revokeObjectURL(url);
				reject(new ImageOptimizationError("DECODE_FAILED", "Il file non contiene un'immagine leggibile."));
			};
			image.src = url;
		});
	}

	async function decodeBlob(blob){
		if(root && typeof root.createImageBitmap === "function"){
			try {
				var bitmap = await root.createImageBitmap(blob, { imageOrientation: "from-image" });
				return { source: bitmap, width: bitmap.width, height: bitmap.height, close: function(){ bitmap.close(); } };
			} catch(_error){
				return decodeWithImageElement(blob);
			}
		}
		return decodeWithImageElement(blob);
	}

	function canvasFor(source, width, height){
		var canvas = root.document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		var context = canvas.getContext("2d", { alpha: true, willReadFrequently: true });
		if(!context){ throw new ImageOptimizationError("CANVAS_UNAVAILABLE", "Canvas immagine non disponibile."); }
		context.clearRect(0, 0, width, height);
		context.drawImage(source, 0, 0, width, height);
		return { canvas: canvas, context: context };
	}

	function canvasHasAlpha(context, width, height){
		var pixels = context.getImageData(0, 0, width, height).data;
		for(var index = 3; index < pixels.length; index += 4){
			if(pixels[index] < 255){ return true; }
		}
		return false;
	}

	async function optimizeImage(blob, metadata, providedOptions){
		var options = mergeOptions(providedOptions);
		metadata = metadata || {};
		if(!blob || typeof blob.size !== "number"){
			throw new ImageOptimizationError("INVALID_SOURCE", "Seleziona un file immagine valido.");
		}
		if(blob.size > options.maxSourceBytes){
			throw new ImageOptimizationError("SOURCE_TOO_LARGE", "Il file sorgente supera il limite consentito.", {
				actualBytes: blob.size,
				maxSourceBytes: options.maxSourceBytes
			});
		}
		if(blob.type && !/^image\//i.test(blob.type)){
			throw new ImageOptimizationError("INVALID_SOURCE", "Seleziona un file immagine supportato.");
		}
		var source = metadata.source || "upload";
		if(source !== "upload" && source !== "canvas-capture"){
			throw new ImageOptimizationError("INVALID_SOURCE_KIND", "Origine immagine non supportata.");
		}

		var decoded;
		try {
			decoded = await decodeBlob(blob);
			if(decoded.width * decoded.height > options.maxDecodedPixels){
				throw new ImageOptimizationError("DECODED_IMAGE_TOO_LARGE", "L'immagine contiene troppi pixel per essere elaborata.", {
					width: decoded.width,
					height: decoded.height,
					maxDecodedPixels: options.maxDecodedPixels
				});
			}
			var dimensions = calculateDimensions(decoded.width, decoded.height, options);
			var alphaCanvas = canvasFor(decoded.source, dimensions.width, dimensions.height);
			var hasAlpha = canvasHasAlpha(alphaCanvas.context, dimensions.width, dimensions.height);
			var result = await optimizeWithEncoder({
				dimensions: dimensions,
				hasAlpha: hasAlpha,
				options: options,
				encode: function(attempt){
					var prepared = attempt.width === dimensions.width && attempt.height === dimensions.height
						? alphaCanvas
						: canvasFor(decoded.source, attempt.width, attempt.height);
					return canvasToEncoded(prepared.canvas, attempt.mimeType, attempt.quality);
				}
			});
			return finalizeResult(result, {
				source: source,
				originalName: metadata.originalName || blob.name || ""
			});
		} catch(error){
			if(error instanceof ImageOptimizationError){ throw error; }
			throw new ImageOptimizationError("PROCESSING_FAILED", "Impossibile ottimizzare l'immagine.", { cause: error && error.message });
		} finally {
			if(decoded && decoded.close){ decoded.close(); }
		}
	}

	return {
		DEFAULT_OPTIONS: DEFAULT_OPTIONS,
		ImageOptimizationError: ImageOptimizationError,
		mergeOptions: mergeOptions,
		utf8Bytes: utf8Bytes,
		dataUrlMimeType: dataUrlMimeType,
		calculateDimensions: calculateDimensions,
		buildDimensionSteps: buildDimensionSteps,
		buildAttemptPlan: buildAttemptPlan,
		fallbackMimeType: fallbackMimeType,
		finalizeResult: finalizeResult,
		optimizeWithEncoder: optimizeWithEncoder,
		optimize: optimizeImage
	};
}));
