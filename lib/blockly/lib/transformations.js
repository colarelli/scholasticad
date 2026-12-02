function blocklyTransformMessage(key) {
    return ScholastiCADBlocklyI18n.transform(key);
}

function transformationBlock(messageKey, args) {
    return {
        init: function () {
            this.jsonInit({
                message0: blocklyTransformMessage(messageKey),
                args0: args,
                previousStatement: "transformation",
                nextStatement: "transformation",
                colour: "#f0932b",
                inputsInline: true
            });
        }
    };
}

function numberInput(name) {
    return { type: "input_value", name: name, check: "Number" };
}

Blockly.Blocks.transformation_move = transformationBlock("move", [numberInput("moveX"), numberInput("moveY"), numberInput("moveZ")]);
Blockly.Blocks.transformation_scale = transformationBlock("scale", [numberInput("scaleX"), numberInput("scaleY"), numberInput("scaleZ")]);
Blockly.Blocks.transformation_rotate = transformationBlock("rotate", [
    numberInput("rotateX"), numberInput("rotateY"), numberInput("rotateZ"),
    { type: "field_dropdown", name: "rotateAround", options: function () {
        return [[blocklyTransformMessage("rotateOrigin"), "origin"], [blocklyTransformMessage("rotateCenter"), "center"]];
    } }
]);
Blockly.Blocks.transformation_twist = transformationBlock("twist", [numberInput("twistAngle"), numberInput("twistT"), numberInput("twistS")]);
Blockly.Blocks.transformation_taper = transformationBlock("taper", [
    numberInput("taperForce"), numberInput("taperPower"),
    { type: "field_dropdown", name: "taperNormal", options: [["X", "X"], ["Y", "Y"], ["Z", "Z"]] },
    { type: "field_dropdown", name: "taperDimensions", options: function () {
        return [[blocklyTransformMessage("width"), "width"], [blocklyTransformMessage("depth"), "depth"], [blocklyTransformMessage("widthDepth"), "widthDepth"]];
    } }
]);
Blockly.Blocks.transformation_bend = transformationBlock("bend", [numberInput("bendForce"), numberInput("bendAngle"), numberInput("bendOffset")]);
Blockly.Blocks.transformation_envelope = {
    init: function () {
        this.jsonInit({
            message0: blocklyTransformMessage("envelope"),
            args0: [{ type: "input_dummy", name: "dummy" }],
            message1: "%1",
            args1: [{ type: "input_statement", name: "firstGeometry" }],
            message2: "%1",
            args2: [{ type: "input_statement", name: "secondGeometry" }],
            message3: "%1",
            args3: [{ type: "field_dropdown", name: "meshFill", options: function () {
                return [[blocklyTransformMessage("full"), "full"], [blocklyTransformMessage("hole"), "hole"]];
            } }],
            previousStatement: null,
            nextStatement: "transformation",
            colour: "#f0932b",
            inputsInline: true
        });
    }
};
