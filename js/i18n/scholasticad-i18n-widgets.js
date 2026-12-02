(function ($) {
    "use strict";

    function refreshTooltip(element) {
        var $element = $(element);
        var tooltipKey = $element.attr("data-sch-i18n-tooltip");
        if (!tooltipKey) { return; }
        var ariaKey = $element.attr("data-sch-i18n-tooltip-aria") || tooltipKey;
        var text = ScholastiCADI18n.t(tooltipKey);

        $element.attr("title", text).attr("aria-label", ScholastiCADI18n.t(ariaKey));
        if ($element.data("bs.tooltip")) {
            var tooltip = $element.data("bs.tooltip");
            var $tip = tooltip && tooltip.tip ? tooltip.tip() : null;
            var tooltipId = $element.attr("aria-describedby");
            var $materializedTip = tooltipId ? $("#" + tooltipId) : $tip;
            var tipStyle = $materializedTip && $materializedTip.length
                ? window.getComputedStyle($materializedTip[0])
                : null;
            var materializedVisible = $materializedTip && $materializedTip.length &&
                $.contains(document.documentElement, $materializedTip[0]) && tipStyle &&
                tipStyle.display !== "none" && tipStyle.visibility !== "hidden";

            $element.tooltip("fixTitle");
            if (materializedVisible) {
                $materializedTip.find(".tooltip-inner").text(text);
            }
        }
    }

    function refreshAllTooltips() {
        $("[data-sch-i18n-tooltip]").each(function () {
            refreshTooltip(this);
        });
    }

    function refreshAddedTooltips(node) {
        if (node.nodeType !== 1) { return; }
        if ($(node).is("[data-sch-i18n-tooltip]")) {
            refreshTooltip(node);
        }
        $(node).find("[data-sch-i18n-tooltip]").each(function () {
            refreshTooltip(this);
        });
    }

    ScholastiCADI18n.onLocaleChanged(refreshAllTooltips);

    $(function () {
        refreshAllTooltips();
        new MutationObserver(function (mutations) {
            mutations.forEach(function (mutation) {
                if (mutation.type === "attributes") {
                    refreshTooltip(mutation.target);
                } else if (mutation.type === "childList") {
                    Array.prototype.forEach.call(mutation.addedNodes, refreshAddedTooltips);
                }
            });
        }).observe(document.body, {
            attributes: true,
            attributeFilter: ["data-sch-i18n-tooltip", "data-sch-i18n-tooltip-aria"],
            childList: true,
            subtree: true
        });
    });
}(window.jQuery));
