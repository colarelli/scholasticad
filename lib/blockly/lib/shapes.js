Blockly.Blocks['math_angle'] = {
  /**
   * Block for numeric angle value.
   * @this Blockly.Block
   */
  init: function() {
    
    //this.setColour('%{BKY_MATH_HUE}');
    this.appendDummyInput()
        .appendField(new Blockly.FieldAngle(0), 'NUM');
    this.setOutput(true, 'Number');
    Blockly.FieldAngle.ROUND = 5;
    // Assign 'this' to a variable for use in the tooltip closure below.
    var thisBlock = this;
    // Number block is trivial.  Use tooltip of parent block if it exists.
    this.setTooltip(function() {
      var parent = thisBlock.getParent();   
      return (parent && parent.getInputsInline() && parent.tooltip) ||
          Blockly.Msg.MATH_NUMBER_TOOLTIP;
    });
  }
};

Blockly.Blocks['shapes_cone'] = {
    
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/cono.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("cone")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var radialSegments = this.sourceBlock_.getInput("radialSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = radialSegments.isVisible();

            radialSegments.setVisible(!radialSegments.isVisible());
            heightSegments.setVisible(!heightSegments.isVisible());
            roundSize.setVisible(!roundSize.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("radialSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("radialSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("radialSegments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("radialSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);
        
        this.setOnChange(function(changeEvent){
            var radialSegments = this.getInput("radialSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(radialSegments != null){radialSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_cylinder'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/cilindro.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("cylinder")+" ");
        
        this.appendValueInput("radiusTop").setCheck('Number').appendField(sugarcadBlocklyShapeT("radiusTop"));
        this.appendValueInput("radiusBottom").setCheck('Number').appendField(sugarcadBlocklyShapeT("radiusBottom"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var radialSegments = this.sourceBlock_.getInput("radialSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = radialSegments.isVisible();

            radialSegments.setVisible(!radialSegments.isVisible());
            heightSegments.setVisible(!heightSegments.isVisible());
            roundSize.setVisible(!roundSize.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("radialSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("radialSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("radialSegments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("radialSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var radialSegments = this.getInput("radialSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(radialSegments != null){radialSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_cube'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/cubo.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("cube")+" ");
        
        this.appendValueInput("width").setCheck('Number').appendField(sugarcadBlocklyShapeT("width"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));
        this.appendValueInput("depth").setCheck('Number').appendField(sugarcadBlocklyShapeT("depth"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var widthSegments = this.sourceBlock_.getInput("widthSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var depthSegments = this.sourceBlock_.getInput("depthSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = widthSegments.isVisible();

            widthSegments.setVisible(!widthSegments.isVisible());
            heightSegments.setVisible(!heightSegments.isVisible());
            depthSegments.setVisible(!depthSegments.isVisible());
            roundSize.setVisible(!roundSize.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("widthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("depthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("depthSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("widthSegments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("depthSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("widthSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("depthSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var widthSegments = this.getInput("widthSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var depthSegments = this.getInput("depthSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(widthSegments != null){widthSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
            if(depthSegments != null){depthSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_halfsphere'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/semisfera.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("halfsphere")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var widthSegments = this.sourceBlock_.getInput("widthSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            
            expanded = widthSegments.isVisible();

            widthSegments.setVisible(!widthSegments.isVisible());
            heightSegments.setVisible(!heightSegments.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("widthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("widthSegments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("widthSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var widthSegments = this.getInput("widthSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            if(widthSegments != null){widthSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_roof'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/tetto.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("roof")+" ");
        
        this.appendValueInput("width").setCheck('Number').appendField(sugarcadBlocklyShapeT("width"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));
        this.appendValueInput("depth").setCheck('Number').appendField(sugarcadBlocklyShapeT("depth"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var widthSegments = this.sourceBlock_.getInput("widthSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var depthSegments = this.sourceBlock_.getInput("depthSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = widthSegments.isVisible();

            widthSegments.setVisible(!widthSegments.isVisible());
            heightSegments.setVisible(!heightSegments.isVisible());
            depthSegments.setVisible(!depthSegments.isVisible());
            roundSize.setVisible(!roundSize.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("widthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("depthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("depthSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("widthSegments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("depthSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("widthSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("depthSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var widthSegments = this.getInput("widthSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var depthSegments = this.getInput("depthSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(widthSegments != null){widthSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
            if(depthSegments != null){depthSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_roundedroof'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/tettoarrotondato.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("roundedroof")+" ");
        
        this.appendValueInput("width").setCheck('Number').appendField(sugarcadBlocklyShapeT("width"));
        this.appendValueInput("depth").setCheck('Number').appendField(sugarcadBlocklyShapeT("depth"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var widthSegments = this.sourceBlock_.getInput("widthSegments");
            var radialSegments = this.sourceBlock_.getInput("radialSegments");
            var depthSegments = this.sourceBlock_.getInput("depthSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");

            expanded = widthSegments.isVisible();

            widthSegments.setVisible(!widthSegments.isVisible());
            radialSegments.setVisible(!radialSegments.isVisible());
            depthSegments.setVisible(!depthSegments.isVisible());
            roundSize.setVisible(!roundSize.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("widthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("radialSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("radialSegments_roundedroof"));
        this.appendValueInput("depthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("depthSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("widthSegments").setVisible(true);
        this.getInput("radialSegments").setVisible(true);
        this.getInput("depthSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("widthSegments").setVisible(false);
            that.getInput("radialSegments").setVisible(false);
            that.getInput("depthSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var widthSegments = this.getInput("widthSegments").connection.targetBlock();
            var radialSegments = this.getInput("radialSegments").connection.targetBlock();
            var depthSegments = this.getInput("depthSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(widthSegments != null){widthSegments.rendered = true}
            if(radialSegments != null){radialSegments.rendered = true}
            if(depthSegments != null){depthSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_pyramid'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/piramide.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("pyramid")+" ");
        
        this.appendValueInput("width").setCheck('Number').appendField(sugarcadBlocklyShapeT("width"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));
        this.appendValueInput("depth").setCheck('Number').appendField(sugarcadBlocklyShapeT("depth"));
        this.appendValueInput("baseSides").setCheck('Number').appendField(ScholastiCADI18n.t("meshProperties.sideCount"));
        this.appendValueInput("regularBase").setCheck('Boolean').appendField(ScholastiCADI18n.t("meshProperties.regularBase"));

        var pyramidUsesLegacySegments = function(block){
            var baseSidesBlock = block.getInputTargetBlock("baseSides");
            if(baseSidesBlock == null){
                return true;
            }
            return Number(baseSidesBlock.getFieldValue("NUM")) === 4;
        };

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var widthSegments = this.sourceBlock_.getInput("widthSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var depthSegments = this.sourceBlock_.getInput("depthSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = roundSize.isVisible();
            var showAdvanced = !expanded;
            var showLegacySegments = showAdvanced && pyramidUsesLegacySegments(this.sourceBlock_);

            widthSegments.setVisible(showLegacySegments);
            heightSegments.setVisible(showLegacySegments);
            depthSegments.setVisible(showLegacySegments);
            roundSize.setVisible(showAdvanced);
            roundPrecision.setVisible(showAdvanced);

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(showAdvanced);
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("widthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("depthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("depthSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("widthSegments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("depthSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("widthSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("depthSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var segmentsVisible = this.getInput("roundSize").isVisible() && pyramidUsesLegacySegments(this);
            this.getInput("widthSegments").setVisible(segmentsVisible);
            this.getInput("heightSegments").setVisible(segmentsVisible);
            this.getInput("depthSegments").setVisible(segmentsVisible);

            var widthSegments = this.getInput("widthSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var depthSegments = this.getInput("depthSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(widthSegments != null){widthSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
            if(depthSegments != null){depthSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_tube'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/tubo.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("tube")+" ");
        
        this.appendValueInput("outerRadius").setCheck('Number').appendField(sugarcadBlocklyShapeT("outerRadius"));
        this.appendValueInput("innerRadius").setCheck('Number').appendField(sugarcadBlocklyShapeT("innerRadius"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundHeight = this.sourceBlock_.getInput("roundHeight");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = heightSegments.isVisible();

            heightSegments.setVisible(!heightSegments.isVisible());

            var meshFill = this.sourceBlock_.getInput("fill");

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            roundSize.setVisible(!roundSize.isVisible());
            roundHeight.setVisible(!roundHeight.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments_tube"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundHeight").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundHeight"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("heightSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundHeight").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("heightSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundHeight").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundHeight =  this.getInput("roundHeight").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(heightSegments != null){heightSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundHeight != null){roundHeight.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_tetrahedron'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/tetraedro.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("tetrahedron")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            var meshFill = this.sourceBlock_.getInput("fill");
            expanded = meshFill.isVisible();

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_octahedron'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/ottaedro.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("octahedron")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            var meshFill = this.sourceBlock_.getInput("fill");
            expanded = meshFill.isVisible();

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_icosahedron'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/icosaedro.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("icosahedron")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            var meshFill = this.sourceBlock_.getInput("fill");
            expanded = meshFill.isVisible();

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_dodecahedron'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/dodecaedro.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("dodecahedron")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            var meshFill = this.sourceBlock_.getInput("fill");
            expanded = meshFill.isVisible();

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var roundSize =  this.getInput("roundSize").connection.targetBlock();
            var roundPrecision =  this.getInput("roundPrecision").connection.targetBlock();
            if(roundSize != null){roundSize.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};


Blockly.Blocks['shapes_heart'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/cuore.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("heart")+" ");
        
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));
        this.appendValueInput("size").setCheck('Number').appendField(sugarcadBlocklyShapeT("size"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var meshFill = this.sourceBlock_.getInput("fill");
            var segments = this.sourceBlock_.getInput("segments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundHeight = this.sourceBlock_.getInput("roundHeight");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = meshFill.isVisible();

            heightSegments.setVisible(!heightSegments.isVisible());
            roundSize.setVisible(!roundSize.isVisible());
            roundHeight.setVisible(!roundHeight.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());
            segments.setVisible(!segments.isVisible());

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");

        this.appendValueInput("segments").setCheck('Number').appendField(sugarcadBlocklyShapeT("precision"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundHeight").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundHeight"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
        
        this.getInput("segments").setVisible(true);
        this.getInput("heightSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundHeight").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("segments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundHeight").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var segments = this.getInput("segments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var roundSize = this.getInput("roundSize").connection.targetBlock();
            var roundHeight = this.getInput("roundHeight").connection.targetBlock();
            var roundPrecision = this.getInput("roundPrecision").connection.targetBlock();
            if(segments != null){segments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundHeight != null){roundHeight.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_star'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/stella.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("star")+" ");
        
        this.appendValueInput("peaks").setCheck('Number').appendField(sugarcadBlocklyShapeT("peaks"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));
        this.appendValueInput("size").setCheck('Number').appendField(sugarcadBlocklyShapeT("size"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/expand.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var meshFill = this.sourceBlock_.getInput("fill");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundHeight = this.sourceBlock_.getInput("roundHeight");
            var roundPrecision = this.sourceBlock_.getInput("roundPrecision");
            
            expanded = meshFill.isVisible();

            heightSegments.setVisible(!heightSegments.isVisible());
            //segments.setVisible(!segments.isVisible());

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            roundSize.setVisible(!roundSize.isVisible());
            roundHeight.setVisible(!roundHeight.isVisible());
            roundPrecision.setVisible(!roundPrecision.isVisible());
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");

        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundHeight").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundHeight"));
        this.appendValueInput("roundPrecision").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundPrecision"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("heightSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundHeight").setVisible(true);
        this.getInput("roundPrecision").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("heightSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundHeight").setVisible(false);
            that.getInput("roundPrecision").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            var roundSize = this.getInput("roundSize").connection.targetBlock();
            var roundHeight = this.getInput("roundHeight").connection.targetBlock();
            var roundPrecision = this.getInput("roundPrecision").connection.targetBlock();
            if(heightSegments != null){heightSegments.rendered = true}
            if(roundSize != null){roundSize.rendered = true}
            if(roundHeight != null){roundHeight.rendered = true}
            if(roundPrecision != null){roundPrecision.rendered = true}
        });
    }
};

Blockly.Blocks['shapes_sphere'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/sfera.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("sphere")+" ");
        
        this.appendValueInput("radius").setCheck('Number').appendField(sugarcadBlocklyShapeT("radius"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/sfera.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var meshFill = this.sourceBlock_.getInput("fill");
            var widthSegments = this.sourceBlock_.getInput("widthSegments");
            var heightSegments = this.sourceBlock_.getInput("heightSegments");
            
            expanded = meshFill.isVisible();

            widthSegments.setVisible(!widthSegments.isVisible());
            heightSegments.setVisible(!heightSegments.isVisible());

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");

        this.appendValueInput("widthSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("heightSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("widthSegments").setVisible(false);
            that.getInput("heightSegments").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var widthSegments = this.getInput("widthSegments").connection.targetBlock();
            var heightSegments = this.getInput("heightSegments").connection.targetBlock();
            if(widthSegments != null){widthSegments.rendered = true}
            if(heightSegments != null){heightSegments.rendered = true}
        });
    }
};


Blockly.Blocks['shapes_text'] = {
    fontList : blocklySugarcadFonts,
    getFontConfig_ : function(fontKey) {
        var fallbackFont = this.fontList["roboto"];
        if(fontKey != null && this.fontList[fontKey] != null){
            return this.fontList[fontKey];
        }
        return fallbackFont;
    },
    normalizeMenuOptions_ : function(options, fallbackValue) {
        var normalized = [];
        if(Array.isArray(options)){
            for(var i = 0; i < options.length; i++){
                var option = options[i];
                if(!Array.isArray(option) || option.length < 2){
                    continue;
                }
                var label = option[0];
            if(typeof label === "function"){
                label = label();
            }
                var value = option[1];
                if(value == null){
                    continue;
                }
                if(label == null){
                    label = String(value);
                }
                normalized.push([label, value]);
            }
        }
        if(normalized.length === 0){
            var fallbackLabel = sugarcadBlocklyFontT("regular");
            normalized.push([fallbackLabel, fallbackValue]);
        }
        return normalized;
    },
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/testo.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("text")+" ");
        
        this.appendDummyInput().appendField(new Blockly.FieldTextInput(sugarcadBlocklyShapeT("defaultText")),"text");
        this.appendValueInput("size").setCheck('Number').appendField(sugarcadBlocklyShapeT("size"));
        this.appendValueInput("height").setCheck('Number').appendField(sugarcadBlocklyShapeT("height"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/sfera.svg",
            15,
            25,
            "*"
        );

        var that = this;

        imageField.clickHandler_ = function(){
            var meshFill = this.sourceBlock_.getInput("fill");
            var curveSegments = this.sourceBlock_.getInput("curveSegments");
            var font = this.sourceBlock_.getInput("font");
            var font_weight = this.sourceBlock_.getInput("font_weight");
            var font_style = this.sourceBlock_.getInput("font_style");
            var roundSize = this.sourceBlock_.getInput("roundSize");
            var roundHeight = this.sourceBlock_.getInput("roundHeight");
            
            
            expanded = meshFill.isVisible();

            font.setVisible(!font.isVisible());
            font_weight.setVisible(!font_weight.isVisible());
            font_style.setVisible(!font_style.isVisible());
            curveSegments.setVisible(!curveSegments.isVisible());
            
            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }

            
            var selectedFont = this.sourceBlock_.getFieldValue("font");
            var rightFont = that.getFontConfig_(selectedFont);
            var stylesMenuOptions = that.normalizeMenuOptions_(rightFont.stylesMenuOptions, " ");
            
            if(stylesMenuOptions.length <= 1){
                this.sourceBlock_.getField("font_style").setVisible(false);
            }
            
            roundSize.setVisible(!roundSize.isVisible());
            roundHeight.setVisible(!roundHeight.isVisible());
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };

        this.appendDummyInput().appendField(imageField,"extend");
        
        var fontsList = [];
        for(var f in this.fontList){
            if(!this.fontList.hasOwnProperty(f)){
                continue;
            }
            var fontName = this.fontList[f].name;
            if(fontName == null){
                fontName = f;
            }
            fontsList.push([fontName,f]);
        }
        if(fontsList.length === 0){
            fontsList.push(["Roboto","roboto"]);
        }

        var rightFont = this.getFontConfig_("roboto");
        var weightMenuOptions = this.normalizeMenuOptions_(rightFont.weightMenuOptions, "regular");
        var stylesMenuOptions = this.normalizeMenuOptions_(rightFont.stylesMenuOptions, " ");

        this.appendDummyInput("font").appendField(new Blockly.FieldDropdown(fontsList),"font");
        this.appendDummyInput("font_weight").appendField(new Blockly.FieldDropdown(weightMenuOptions),"font_weight");
        this.appendDummyInput("font_style").appendField(new Blockly.FieldDropdown(stylesMenuOptions),"font_style");
        
        if(stylesMenuOptions.length > 1){
            this.getField("font_style").setVisible(true);
        }else{
            this.getField("font_style").setVisible(false);
        }
        
        this.appendValueInput("curveSegments").setCheck('Number').appendField(sugarcadBlocklyShapeT("curveSegments_text"));
        this.appendValueInput("roundSize").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundSize"));
        this.appendValueInput("roundHeight").setCheck('Number').appendField(sugarcadBlocklyShapeT("roundHeight"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
        
        this.getInput("font").setVisible(true);
        this.getInput("font_weight").setVisible(true);
        this.getInput("font_style").setVisible(true);
        this.getInput("curveSegments").setVisible(true);
        this.getInput("roundSize").setVisible(true);
        this.getInput("roundHeight").setVisible(true);
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("font").setVisible(false);
            that.getInput("font_weight").setVisible(false);
            that.getInput("font_style").setVisible(false);
            that.getInput("curveSegments").setVisible(false);
            that.getInput("roundSize").setVisible(false);
            that.getInput("roundHeight").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(this.setFontWeightsAndStyles_);
    },
    setFontWeightsAndStyles_ : function(changeEvent) {
        var curveSegments = this.getInput("curveSegments").connection.targetBlock();
        var roundSize =  this.getInput("roundSize").connection.targetBlock();
        var roundHeight =  this.getInput("roundHeight").connection.targetBlock();
        var fontStyle = this.getInput("font_style");
        
        
        if(changeEvent != null && (changeEvent.name == "font") && (changeEvent.newValue != changeEvent.oldValue)){
            var selectedFont = this.getFieldValue('font');
            var rightFont = this.getFontConfig_(selectedFont);
        
            var weightMenuOptions = this.normalizeMenuOptions_(rightFont.weightMenuOptions, "regular");
            var stylesMenuOptions = this.normalizeMenuOptions_(rightFont.stylesMenuOptions, " ");
            
            this.getField("font_weight").menuGenerator_ = weightMenuOptions;
            this.getField("font_weight").setValue(weightMenuOptions[0][1]);

            this.getField("font_style").menuGenerator_ = stylesMenuOptions;
            this.getField("font_style").setValue(stylesMenuOptions[0][1]);        
            
            if(stylesMenuOptions.length > 1){
                this.getField("font_style").setVisible(true);
            }else{
                this.getField("font_style").setVisible(false);
            }
        }
        if(curveSegments != null){curveSegments.rendered = true}
        if(roundSize != null){roundSize.rendered = true}
        if(roundHeight != null){roundHeight.rendered = true}
        this.render(false);
        
    }
};

Blockly.Blocks['shapes_torus'] = {
    init : function(){
        this.appendDummyInput().appendField(new Blockly.FieldImage(
            "lib/blockly/img/toro.svg",
            24,
            24
        ));
        this.appendDummyInput().appendField(sugarcadBlocklyShapeT("torus")+" ");
        
        this.appendValueInput("radius").appendField(sugarcadBlocklyShapeT("radius"));
        this.appendValueInput("tube").appendField(sugarcadBlocklyShapeT("torus_tube"));

        var imageField = new Blockly.FieldImage(
            "lib/blockly/img/sfera.svg",
            15,
            25,
            "*"
        );
        imageField.clickHandler_ = function(){
            var meshFill = this.sourceBlock_.getInput("fill");
            var radialSegments = this.sourceBlock_.getInput("radialSegments");
            var tubularSegments = this.sourceBlock_.getInput("tubularSegments");
            
            expanded = meshFill.isVisible();

            radialSegments.setVisible(!radialSegments.isVisible());
            tubularSegments.setVisible(!tubularSegments.isVisible());

            if(expanded){
                this.setValue("lib/blockly/img/expand.svg");
            }else{
                this.setValue("lib/blockly/img/retract.svg");
            }
            
            meshFill.setVisible(!meshFill.isVisible());
            this.forceRerender();
            this.sourceBlock_.render(false);
        };
        this.appendDummyInput().appendField(imageField,"extend");

        this.appendValueInput("radialSegments").appendField(sugarcadBlocklyShapeT("widthSegments"));
        this.appendValueInput("tubularSegments").appendField(sugarcadBlocklyShapeT("heightSegments"));
        this.appendDummyInput("fill").appendField(new Blockly.FieldDropdown(
            [
                [ sugarcadBlocklyShapeT("full"), "full" ],
                [ sugarcadBlocklyShapeT("hole"), "hole" ]
            ]
        ),"meshFill");
            
        this.getInput("fill").setVisible(true);

        this.appendStatementInput("transformations").setCheck("transformation");;
        this.setColour("#eb4d4b");
        this.setPreviousStatement(true,blocklyShapesList);         
        this.setNextStatement(true,blocklyShapesList);

        this.svgGroup_.style.opacity = 0;
        
        var that = this;
        setTimeout(function(){
            that.getInput("radialSegments").setVisible(false);
            that.getInput("tubularSegments").setVisible(false);
            that.getInput("fill").setVisible(false);

            imageField.setValue("lib/blockly/img/expand.svg");
            imageField.forceRerender();

            that.render(false);
            that.svgGroup_.style.opacity = 1;
        },0);

        this.setOnChange(function(changeEvent){
            var radialSegments = this.getInput("radialSegments").connection.targetBlock();
            var tubularSegments = this.getInput("tubularSegments").connection.targetBlock();
            if(radialSegments != null){radialSegments.rendered = true}
            if(tubularSegments != null){tubularSegments.rendered = true}
        });
    }
};
