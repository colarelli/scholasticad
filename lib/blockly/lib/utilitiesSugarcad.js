function sugarcadBlocklyShapeT(key) {
    return ScholastiCADI18n.t("blocklyTool.shape." + key);
}

var sugarcadBlocklyFontCatalogKeys = {
    light: "blocklyTool.font.light",
    regular: "legacy.font.normal",
    medium: "legacy.font.medium",
    semibold: "blocklyTool.font.semiBold",
    bold: "legacy.font.bold",
    italic: "legacy.font.italic",
    thin: "legacy.font.thin",
    extralight: "blocklyTool.font.extraLight",
    extrathin: "legacy.font.ultraThin",
    extrabold: "legacy.font.extraBold",
    superbold: "legacy.font.superBold",
    condensed_light: "blocklyTool.font.condensedLight",
    condensed: "blocklyTool.font.condensed",
    condensed_bold: "legacy.font.condensedBold"
};

function sugarcadBlocklyFontT(key) {
    return ScholastiCADI18n.t(sugarcadBlocklyFontCatalogKeys[key]);
}

window.blocklySugarcadFonts = {
    'cadbengali': {
        name: "CAD Bengali Serif",
        weightMenuOptions: [
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"]
        ],
        stylesMenuOptions: [[function () { return sugarcadBlocklyFontT("regular"); }, " "]]
    },
    'cadscript': {
        name : "CAD Script",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"]
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "]
        ]
    },
    'gentilis': {
        name : "Gentilis",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"]
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "]
        ]
    },
    'helvetiker': {
        name : "Helvetiker",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"]
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "]
        ]
    },
    'lato': {
        name : "CAD Interface Sans",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("thin"); }, "thin"],
            [function () { return sugarcadBlocklyFontT("light"); }, "light"],
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("medium"); }, "medium"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"],
            [function () { return sugarcadBlocklyFontT("extrabold"); }, "extrabold"]
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "],
            [function () { return sugarcadBlocklyFontT("italic"); }, "italic"]
        ]
    },
    'optimer': {
        name : "Optimer",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"]
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "]
        ]
    },
    'orbitron': {
        name : "CAD Geometric",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"],
            [function () { return sugarcadBlocklyFontT("extrabold"); }, "extrabold"]
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "]
        ]
    },
    'roboto': {
        name : "CAD Humanist",
        weightMenuOptions : [
            [function () { return sugarcadBlocklyFontT("extrathin"); }, "thin"],
            [function () { return sugarcadBlocklyFontT("thin"); }, "light"],
            [function () { return sugarcadBlocklyFontT("condensed_light"); }, "condensed_light"],
            [function () { return sugarcadBlocklyFontT("regular"); }, "regular"],
            [function () { return sugarcadBlocklyFontT("condensed"); }, "condensed"],
            [function () { return sugarcadBlocklyFontT("medium"); }, "medium"],
            [function () { return sugarcadBlocklyFontT("bold"); }, "bold"],
            [function () { return sugarcadBlocklyFontT("condensed_bold"); }, "condensed_bold"],
            [function () { return sugarcadBlocklyFontT("extrabold"); }, "extrabold"]
            
        ],
        stylesMenuOptions : [
            [function () { return sugarcadBlocklyFontT("regular"); }, " "],
            [function () { return sugarcadBlocklyFontT("italic"); }, "italic"]
        ]
    },
};

window.blocklyShapesList = [
    "shapes_cone",
    "shapes_cylinder",
    "shapes_cube",
    "shapes_halfsphere",
    "shapes_roof",
    "shapes_roundedroof",
    "shapes_pyramid",
    "shapes_tube",
    "shapes_tetrahedron",
    "shapes_octahedron",
    "shapes_icosahedron",
    "shapes_dodecahedron",
    "shapes_heart",
    "shapes_star",
    "shapes_sphere",
    "shapes_text",
    "shapes_torus"
];
