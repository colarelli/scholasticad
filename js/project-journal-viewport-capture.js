(function(root, factory){
	var api = factory(root);
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADProjectJournalViewportCapture = api; }
}(typeof window !== "undefined" ? window : this, function(root){
	"use strict";

	var STATES = {
		IDLE: "idle",
		AIMING: "aiming",
		CAPTURING: "capturing",
		ERROR: "error"
	};

	function ViewportCaptureError(code, message, details){
		this.name = "ViewportCaptureError";
		this.code = code;
		this.message = message;
		this.details = details || null;
		if(Error.captureStackTrace){ Error.captureStackTrace(this, ViewportCaptureError); }
	}
	ViewportCaptureError.prototype = Object.create(Error.prototype);
	ViewportCaptureError.prototype.constructor = ViewportCaptureError;

	function createSession(image){
		return {
			state: STATES.IDLE,
			previousImage: null,
			image: image || null,
			error: null,
			accepted: true
		};
	}

	function rejectTransition(session){
		return {
			state: session.state,
			previousImage: session.previousImage,
			image: session.image,
			error: session.error,
			accepted: false
		};
	}

	function transition(session, eventName, payload){
		session = session || createSession(null);
		payload = payload || {};

		if(eventName === "BEGIN"){
			if(session.state === STATES.AIMING || session.state === STATES.CAPTURING){
				return rejectTransition(session);
			}
			var currentImage = Object.prototype.hasOwnProperty.call(payload, "image") ? payload.image : session.image;
			return {
				state: STATES.AIMING,
				previousImage: currentImage || null,
				image: currentImage || null,
				error: null,
				accepted: true
			};
		}

		if(eventName === "CAPTURE"){
			if(session.state !== STATES.AIMING){ return rejectTransition(session); }
			return {
				state: STATES.CAPTURING,
				previousImage: session.previousImage,
				image: session.previousImage,
				error: null,
				accepted: true
			};
		}

		if(eventName === "CANCEL"){
			if(session.state !== STATES.AIMING){ return rejectTransition(session); }
			return createSession(session.previousImage);
		}

		if(eventName === "FAIL"){
			if(session.state !== STATES.CAPTURING){ return rejectTransition(session); }
			return {
				state: STATES.ERROR,
				previousImage: null,
				image: session.previousImage,
				error: payload.error || null,
				accepted: true
			};
		}

		if(eventName === "SUCCEED"){
			if(session.state !== STATES.CAPTURING){ return rejectTransition(session); }
			if(!payload.image || payload.image.source !== "canvas-capture"){
				return transition(session, "FAIL", {
					error: new ViewportCaptureError("INVALID_RESULT", "La cattura ottimizzata non è valida.")
				});
			}
			return createSession(payload.image);
		}

		if(eventName === "RESET"){
			return createSession(Object.prototype.hasOwnProperty.call(payload, "image") ? payload.image : null);
		}

		return rejectTransition(session);
	}

	function canvasToBlob(canvas){
		return new Promise(function(resolve, reject){
			try {
				canvas.toBlob(function(blob){
					if(!blob || !blob.size){
						reject(new ViewportCaptureError("BLOB_FAILED", "Il browser non ha prodotto l'immagine della vista."));
						return;
					}
					if(blob.type && blob.type !== "image/png"){
						reject(new ViewportCaptureError("BLOB_MIME_MISMATCH", "Il browser ha prodotto un formato inatteso.", {
							actualMimeType: blob.type
						}));
						return;
					}
					resolve(blob);
				}, "image/png");
			} catch(error){
				reject(new ViewportCaptureError("BLOB_FAILED", "Impossibile acquisire la vista 3D.", {
					cause: error && error.message
				}));
			}
		});
	}

	function decodeWithImage(blob, browserRoot){
		return new Promise(function(resolve, reject){
			if(!browserRoot || !browserRoot.URL || typeof browserRoot.Image !== "function"){
				reject(new ViewportCaptureError("DECODE_UNAVAILABLE", "Il browser non può controllare l'immagine acquisita."));
				return;
			}
			var url = browserRoot.URL.createObjectURL(blob);
			var image = new browserRoot.Image();
			image.onload = function(){
				browserRoot.URL.revokeObjectURL(url);
				resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, close: function(){} });
			};
			image.onerror = function(){
				browserRoot.URL.revokeObjectURL(url);
				reject(new ViewportCaptureError("DECODE_FAILED", "L'immagine acquisita non è leggibile."));
			};
			image.src = url;
		});
	}

	async function decodeBlob(blob, browserRoot){
		if(browserRoot && typeof browserRoot.createImageBitmap === "function"){
			try {
				var bitmap = await browserRoot.createImageBitmap(blob);
				return {
					source: bitmap,
					width: bitmap.width,
					height: bitmap.height,
					close: function(){ bitmap.close(); }
				};
			} catch(_error){
				return decodeWithImage(blob, browserRoot);
			}
		}
		return decodeWithImage(blob, browserRoot);
	}

	async function analyzeBlob(blob, browserRoot){
		browserRoot = browserRoot || root;
		if(!browserRoot || !browserRoot.document){
			throw new ViewportCaptureError("ANALYSIS_UNAVAILABLE", "Controllo della cattura non disponibile.");
		}
		var decoded;
		try {
			decoded = await decodeBlob(blob, browserRoot);
			if(!decoded.width || !decoded.height){
				throw new ViewportCaptureError("EMPTY_CAPTURE", "La vista 3D non ha dimensioni valide.");
			}
			var sampleWidth = Math.min(32, decoded.width);
			var sampleHeight = Math.max(1, Math.min(32, Math.round(decoded.height * sampleWidth / decoded.width)));
			var canvas = browserRoot.document.createElement("canvas");
			canvas.width = sampleWidth;
			canvas.height = sampleHeight;
			var context = canvas.getContext("2d", { willReadFrequently: true });
			if(!context){
				throw new ViewportCaptureError("ANALYSIS_UNAVAILABLE", "Controllo della cattura non disponibile.");
			}
			context.drawImage(decoded.source, 0, 0, sampleWidth, sampleHeight);
			var pixels = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
			var colors = {};
			var opaquePixels = 0;
			for(var index = 0; index < pixels.length; index += 4){
				var alpha = pixels[index + 3];
				if(alpha > 8){ opaquePixels += 1; }
				colors[
					(pixels[index] >> 4) + "," +
					(pixels[index + 1] >> 4) + "," +
					(pixels[index + 2] >> 4) + "," +
					(alpha >> 4)
				] = true;
			}
			return {
				width: decoded.width,
				height: decoded.height,
				opaquePixels: opaquePixels,
				sampledPixels: sampleWidth * sampleHeight,
				colorBuckets: Object.keys(colors).length
			};
		} finally {
			if(decoded && decoded.close){ decoded.close(); }
		}
	}

	async function captureCanvas(canvas, renderFrame, options){
		options = options || {};
		if(!canvas || typeof canvas.toBlob !== "function" || !canvas.width || !canvas.height){
			throw new ViewportCaptureError("CANVAS_UNAVAILABLE", "La vista 3D non è disponibile.");
		}
		if(typeof renderFrame !== "function"){
			throw new ViewportCaptureError("RENDER_UNAVAILABLE", "La vista 3D non può essere aggiornata.");
		}

		var width = canvas.width;
		var height = canvas.height;
		try {
			renderFrame();
		} catch(error){
			throw new ViewportCaptureError("RENDER_FAILED", "Impossibile preparare la vista 3D.", {
				cause: error && error.message
			});
		}
		var blob = await canvasToBlob(canvas);
		if(canvas.width !== width || canvas.height !== height){
			throw new ViewportCaptureError("VIEWPORT_RESIZED", "La vista è stata ridimensionata durante la cattura. Riprova.");
		}

		var analyzer = options.analyzeBlob || analyzeBlob;
		var analysis = await analyzer(blob, options.root || root);
		if(!analysis || analysis.opaquePixels <= 0){
			throw new ViewportCaptureError("EMPTY_CAPTURE", "La cattura della vista 3D è vuota.");
		}
		if(analysis.colorBuckets <= 1){
			throw new ViewportCaptureError("UNIFORM_CAPTURE", "La cattura non contiene dettagli visibili. Inquadra il modello e riprova.");
		}
		return {
			blob: blob,
			width: width,
			height: height,
			analysis: analysis,
			method: "render-then-canvas-toBlob"
		};
	}

	return {
		STATES: STATES,
		ViewportCaptureError: ViewportCaptureError,
		createSession: createSession,
		transition: transition,
		analyzeBlob: analyzeBlob,
		captureCanvas: captureCanvas
	};
}));
