(function () {
    "use strict";
    sugarcadApp.run(function ($rootScope) {
        $rootScope.i18n = ScholastiCADI18n;
        ScholastiCADI18n.onLocaleChanged(function () { $rootScope.$evalAsync(); });
        ScholastiCADI18n.init().then(function () { $rootScope.$evalAsync(); });
    });
}());
