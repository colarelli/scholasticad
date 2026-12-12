/* V2 slider and numeric editor share one Angular model. The editor formats
 * a separate view value and submits only intentional, natively valid edits. */
function installNumericRangeParser(rangeModel) {
    rangeModel.$parsers.push(function(value) {
        if (rangeModel.$isEmpty(value)) return null;
        var numeric = Number(value);
        return isFinite(numeric) ? numeric : undefined;
    });
}

// Reuse the same value boundary for legacy scalar ranges without mounting
// the V2 thumb UI or changing their native interaction/ranges.
sugarcadApp.directive('numericRangeModel', function() {
    return { restrict: 'A', require: 'ngModel', link: function(scope, element, attrs, model) {
        installNumericRangeParser(model);
    }};
});

sugarcadApp.directive('inspectorThumbValue', ['$window', function($window) {
    return {
        restrict: 'A',
        link: function(scope, element, attrs) {
            var root = element[0];
            var range = root.querySelector('input[type="range"]');
            // Archi retains its own live draft and validation while sharing thumb travel.
            var liveDraft = attrs.inspectorLiveDraft !== undefined;
            var number = root.querySelector(liveDraft ? '.inspector-thumb-value-number' : 'input[type="number"]');
            var box = root.querySelector('.inspector-thumb-value-box') || number;
            if (!range || !number) return;
            var frame;
            // The legacy editor uses the native range as its sole Angular model.
            // A second number model would validate stored values such as the zero
            // thickness of a solid Lathe against the hollow wall's minimum.
            var useRangeModel = liveDraft || attrs.inspectorUseRangeModel !== undefined;
            var modelExpression = (useRangeModel ? range : number).getAttribute('ng-model').replace(/^::/, '');
            // This bundled Angular version treats range as a text input. Parse
            // its DOM view value before writing the shared numeric model, for
            // native track/keyboard input and our custom thumb gesture alike.
            var rangeModel = angular.element(range).controller('ngModel');
            var numberModel = angular.element(number).controller('ngModel');
            var numericInput = number.ownerDocument.createElement('input');
            numericInput.type = 'number';
            // Angular has linked the numeric ngModel already. Change the DOM
            // editor so it can show the locale separator without browser sanitization.
            number.type = 'text';
            number.inputMode = 'decimal';
            var draft = false;
            var displayed = '';
            var formatLocale;
            var formatter;
            if (!useRangeModel) installNumericRangeParser(rangeModel);

            function position() {
                frame = null;
                var bounds = root.getBoundingClientRect();
                // Rects include CSS zoom; left uses the element's layout pixels.
                var zoom = bounds.width / parseFloat($window.getComputedStyle(root).width) || 1;
                var boxWidth = box.getBoundingClientRect().width;
                // The hidden native thumb has the same travel as the visible box.
                range.style.setProperty('--inspector-slider-handle-width', boxWidth / zoom + 'px');
                var min = Number(range.min || 0);
                var max = Number(range.max || 100);
                var current = gesture?.preview ?? Number(scope.$eval(modelExpression));
                var fraction = max > min && isFinite(current) ? Math.max(0, Math.min(1, (current - min) / (max - min))) : 0;
                var left = fraction * Math.max(0, bounds.width - boxWidth);
                box.style.left = left / zoom + 'px';
            }
            function schedule() {
                if (frame == null) frame = $window.requestAnimationFrame(position);
            }
            function locale() {
                return $window.ScholastiCADI18n?.getLocale();
            }
            function showNumber(value) {
                if (liveDraft) return;
                var currentLocale = locale();
                if (!formatter || currentLocale !== formatLocale) {
                    formatLocale = currentLocale;
                    formatter = new Intl.NumberFormat(currentLocale, {
                        maximumFractionDigits: useRangeModel ? Math.max(2, (range.step.split('.')[1] || '').length) : 2,
                        useGrouping: false
                    });
                }
                displayed = value != null && value !== '' && isFinite(value) ? formatter.format(value) : '';
                number.value = displayed;
            }
            if (numberModel && !useRangeModel) {
                numberModel.$render = function() {
                    if (!draft) showNumber(gesture?.preview ?? numberModel.$viewValue);
                };
            }
            function captureEdit(event) {
                event.stopImmediatePropagation();
                draft = number.value !== displayed;
            }
            function prepareNumber(text) {
                for (var name of ['min', 'max', 'step', 'value']) {
                    var attribute = number.getAttribute(name);
                    if (attribute === null) numericInput.removeAttribute(name);
                    else numericInput.setAttribute(name, attribute);
                }
                numericInput.value = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(text)
                    ? String(Number(text.replace(',', '.'))) : '';
            }
            function finishEdit() {
                var current = scope.$eval(modelExpression);
                if (draft) prepareNumber(number.value.trim());
                var commit = draft && !number.disabled && numericInput.value !== '' && numericInput.validity.valid;
                draft = false;
                if (commit && useRangeModel && numericInput.valueAsNumber !== Number(current)) {
                    setValue(numericInput.valueAsNumber, true);
                } else if (commit && !useRangeModel && numericInput.valueAsNumber !== current) {
                    var value = numericInput.value;
                    var submit = function() {
                        numberModel.$setViewValue(value, 'input');
                        numberModel.$commitViewValue();
                    };
                    if (scope.$root.$$phase) submit();
                    else scope.$apply(submit);
                }
                showNumber(scope.$eval(modelExpression));
            }
            function keydown(event) {
                if (event.key === 'Escape' || event.key === 'Enter') {
                    event.preventDefault();
                    event.stopPropagation();
                    if (event.key === 'Escape') {
                        draft = false;
                        showNumber(scope.$eval(modelExpression));
                    }
                    number.blur();
                } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && number.getAttribute('step') !== 'any') {
                    prepareNumber(draft ? number.value.trim() : String(scope.$eval(modelExpression)));
                    if (numericInput.value === '') return;
                    event.preventDefault();
                    event.stopPropagation();
                    if (event.key === 'ArrowUp') numericInput.stepUp();
                    else numericInput.stepDown();
                    var decimal = formatter.formatToParts(1.1).find(function(part) {return part.type === 'decimal';});
                    number.value = numericInput.value.replace('.', decimal.value);
                    draft = number.value !== displayed;
                }
            }
            // Gesture-local bookkeeping only; ngModel remains the sole value source.
            var gesture = null;
            var suppressClick = false;
            function pointerdown(event) {
                if (gesture || event.isPrimary === false || event.button !== 0 || range.disabled || number.disabled) return;
                var bounds = root.getBoundingClientRect();
                gesture = { id: event.pointerId, x: event.clientX, value: Number(scope.$eval(modelExpression)),
                    length: Math.max(1, bounds.width - box.getBoundingClientRect().width), min: Number(range.min || 0),
                    previewOwner: scope.$eval(attrs.inspectorDragOnRelease),
                    max: Number(range.max || 100), step: range.step === 'any' ? 0 : Number(range.step || 1), dragging: false };
                suppressClick = false;
                if (gesture.previewOwner) $window.addEventListener('keydown', cancelDrag, true);
                box.setPointerCapture(event.pointerId);
                event.preventDefault();
            }
            function pointermove(event) {
                if (!gesture || gesture.id !== event.pointerId) return;
                var delta = event.clientX - gesture.x;
                if (!gesture.dragging && Math.abs(delta) < 4) return;
                if (!gesture.dragging) {
                    gesture.dragging = true;
                    number.blur();
                    root.classList.add('is-dragging');
                }
                event.preventDefault();
                // Same box-center travel as display; preserve the grab offset.
                var value = gesture.value + delta / gesture.length * (gesture.max - gesture.min);
                value = Math.max(gesture.min, Math.min(gesture.max, value));
                if (gesture.step > 0) value = gesture.min + Math.round((value - gesture.min) / gesture.step) * gesture.step;
                value = Number(Math.max(gesture.min, Math.min(gesture.max, value)).toPrecision(12));
                if (gesture.previewOwner) {
                    gesture.preview = value;
                    showNumber(value);
                    schedule();
                } else {
                    setValue(value, false);
                }
            }
            function setValue(value, commit) {
                var submit = function() {
                    // Isometry reads the native range synchronously in ng-change.
                    if (useRangeModel) range.value = String(value);
                    rangeModel.$setViewValue(String(value), 'input');
                    if (commit) rangeModel.$commitViewValue();
                    rangeModel.$render();
                };
                if (scope.$root.$$phase) submit();
                else scope.$apply(submit);
            }
            function cancelDrag(event) {
                if (event.key === 'Escape' && gesture?.previewOwner) {
                    event.preventDefault();
                    event.stopPropagation();
                    finishPointer({pointerId:gesture.id, type:'pointercancel'});
                }
            }
            function finishPointer(event) {
                if (!gesture || gesture.id !== event.pointerId) return;
                var ended = gesture;
                gesture = null;
                $window.removeEventListener('keydown', cancelDrag, true);
                root.classList.remove('is-dragging');
                suppressClick = ended.dragging;
                if (box.hasPointerCapture(ended.id)) box.releasePointerCapture(ended.id);
                if (ended.previewOwner && ended.dragging) {
                    showNumber(scope.$eval(modelExpression));
                    if (event.type === 'pointerup' && ended.previewOwner === scope.$eval(attrs.inspectorDragOnRelease) &&
                        ended.preview !== undefined &&
                        ended.preview !== Number(scope.$eval(modelExpression))) setValue(ended.preview, true);
                    schedule();
                }
                if (event.type === 'pointerup' && !ended.dragging) {
                    number.focus();
                    number.select();
                }
            }
            function click(event) {
                if (suppressClick) {
                    event.preventDefault();
                    event.stopPropagation();
                    suppressClick = false;
                }
            }
            box.addEventListener('pointerdown', pointerdown);
            box.addEventListener('pointermove', pointermove);
            box.addEventListener('pointerup', finishPointer);
            box.addEventListener('pointercancel', finishPointer);
            box.addEventListener('lostpointercapture', finishPointer);
            box.addEventListener('click', click, true);
            if (!liveDraft) {
                number.addEventListener('input', captureEdit, true);
                number.addEventListener('change', captureEdit, true);
                number.addEventListener('blur', finishEdit, true);
                number.addEventListener('keydown', keydown);
            }
            var unwatch = scope.$watchGroup([modelExpression, locale], function() {
                if (!draft) showNumber(gesture?.preview ?? scope.$eval(modelExpression));
                schedule();
            });
            var observer = new $window.ResizeObserver(schedule);
            observer.observe(root);
            observer.observe(box);
            var attributes = new $window.MutationObserver(schedule);
            attributes.observe(range, { attributes: true, attributeFilter: ['min', 'max', 'step', 'disabled'] });
            $window.addEventListener('resize', schedule);
            schedule();
            scope.$on('$destroy', function() {
                if (gesture && box.hasPointerCapture(gesture.id)) box.releasePointerCapture(gesture.id);
                gesture = null;
                $window.removeEventListener('keydown', cancelDrag, true);
                box.removeEventListener('pointerdown', pointerdown);
                box.removeEventListener('pointermove', pointermove);
                box.removeEventListener('pointerup', finishPointer);
                box.removeEventListener('pointercancel', finishPointer);
                box.removeEventListener('lostpointercapture', finishPointer);
                box.removeEventListener('click', click, true);
                unwatch();
                observer.disconnect();
                attributes.disconnect();
                $window.removeEventListener('resize', schedule);
                if (frame != null) $window.cancelAnimationFrame(frame);
                number.removeEventListener('input', captureEdit, true);
                number.removeEventListener('change', captureEdit, true);
                number.removeEventListener('blur', finishEdit, true);
                number.removeEventListener('keydown', keydown);
            });
        }
    };
}]);
