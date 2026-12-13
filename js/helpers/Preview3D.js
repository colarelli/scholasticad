/**
 * Preview3D - Libreria condivisa per inizializzare e gestire la preview 3D
 * 
 * Fornisce una preview 3D completa con griglia, luci, controlli orbit,
 * identica a quella usata nella home page e in freehand.
 * 
 * Uso:
 *   var preview3D = new Preview3D({
 *     containerSelector: '#spline-geometry-panel .preview-area .canvas',
 *     gridSize: {w: 250, h: 190},
 *     gridStep: 1,
 *     font: loadedFonts["lato-regular"]
 *   });
 *   
 *   if(preview3D.init()) {
 *     // Aggiungi mesh alla scena
 *     preview3D.addMesh(mesh);
 *     preview3D.render();
 *   }
 */

(function() {
  'use strict';

  function Preview3D(config) {
    this.config = config || {};
    this.containerSelector = config.containerSelector || '.preview-area .canvas';
    this.gridSize = config.gridSize || {w: 250, h: 190};
    this.gridStep = config.gridStep || 1;
    this.font = config.font || null;
    this.onRender = config.onRender || null;
    this.maxPlaneHeight = config.maxPlaneHeight || 200;
    this.maxPlaneVisible = config.maxPlaneVisible !== undefined ? config.maxPlaneVisible : true;
    
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.gridHelper = null;
    this.backgroundPlane = null;
    this.maxHeightPlane = null;
    this.ambientLight = null;
    this.steadyLight = null;
    this.directionalLights = [];
    this.container = null;
    this.animationFrame = null;
  }

  Preview3D.prototype.init = function() {
    // Trova il container
    this.container = $(this.containerSelector);
    if(this.container.length === 0) {
      console.warn('Preview3D: container non trovato:', this.containerSelector);
      return false;
    }

    var width = this.container.width();
    var height = this.container.height();
    
    // Se width o height sono 0, usa valori di default
    if(width === 0 || height === 0) {
      console.warn('Preview3D: dimensioni container non valide, uso default 500x500');
      width = 500;
      height = 500;
    }

    // Pulisci container
    this.container.empty();

    // Crea scena
    this.scene = new THREE.Scene();

    // Crea camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 1, 100000);
    this.camera.position.set(0, 130, 130);
    this.camera.lookAt(new THREE.Vector3(0, 0, 0));

    // Crea renderer (identico a freehand)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: false,
      alpha: true
    });
    // setClearColor senza alpha per sfondo bianco opaco (come freehand)
    this.renderer.setClearColor(0xffffff, 1); // Bianco opaco, identico a freehand
    
    // Pixel ratio (identico a freehand)
    if(typeof sniff !== 'undefined' && sniff.mobile != null) {
      this.renderer.setPixelRatio(1);
    } else {
      this.renderer.setPixelRatio(window.devicePixelRatio || 1);
    }
    
    this.renderer.setSize(width, height);
    this.container.append(this.renderer.domElement);

    // Aggiungi camera alla scena (come in freehand)
    this.scene.add(this.camera);

    // Crea griglia (Workplane) - identico a freehand
    if(typeof THREE.Workplane !== 'undefined') {
      console.log('Preview3D: creando Workplane con gridSize:', this.gridSize, 'gridStep:', this.gridStep, 'font:', this.font ? 'presente' : 'null');
      this.gridHelper = new THREE.Workplane(
        {w: this.gridSize.w, h: this.gridSize.h},
        this.gridStep,
        this.font
      );
      this.scene.add(this.gridHelper);
      console.log('Preview3D: Workplane aggiunto alla scena');
    } else {
      console.warn('Preview3D: THREE.Workplane non disponibile');
    }

    // Aggiungi piano di fondo (come nella home page) - identico a freehand
    if(typeof THREE.PlaneBufferGeometry !== 'undefined' && typeof THREE.MeshLambertMaterial !== 'undefined') {
      this.backgroundPlane = new THREE.Mesh(
        new THREE.PlaneBufferGeometry(this.gridSize.w, this.gridSize.h, 1, 1),
        new THREE.MeshLambertMaterial({
          visible: true,
          color: 0xffffff,
          side: THREE.FrontSide,
          transparent: true,
          opacity: 0.1
        })
      );
      this.backgroundPlane.name = "backgroundPlane";
      this.backgroundPlane.receiveShadow = true;
      this.backgroundPlane.rotation.x = 270 * Math.PI / 180; // 90° in radianti (come nella home)
      this.scene.add(this.backgroundPlane);
      console.log('Preview3D: piano di fondo aggiunto alla scena');
    }

    // Aggiungi piano verticale (maxHeightPlane) se è visibile
    if(this.maxPlaneVisible && typeof THREE.MaxHeightPlane !== 'undefined') {
      this.maxHeightPlane = new THREE.MaxHeightPlane(
        {w: this.gridSize.w, h: this.maxPlaneHeight},
        this.font
      );
      this.maxHeightPlane.position.copy(new THREE.Vector3(
        0,
        this.maxPlaneHeight / 2,
        -this.gridSize.h / 2
      ));
      this.maxHeightPlane.visible = true;
      this.scene.add(this.maxHeightPlane);
      console.log('Preview3D: piano verticale aggiunto alla scena');
    }

    // Crea luci direzionali (identico a freehand)
    var lightPositions = [
      [0, 10000, 0],   // sole
      [0, -10000, 0]   // inferi
    ];
    
    // In freehand usa gridSize = 200 per le shadow camera
    var gridSizeForShadows = 200;
    
    for(var i = 0; i < lightPositions.length; i++) {
      var position = lightPositions[i];
      var light = new THREE.DirectionalLight(0xffffff, 0.5 - (i * 0.02));
      
      if(i === 0) {
        light.castShadow = true;
      } else {
        light.castShadow = false;
      }
      
      light.shadow.camera.visible = true;
      light.shadow.camera.left = -gridSizeForShadows / 2;
      light.shadow.camera.right = gridSizeForShadows / 2;
      light.shadow.camera.top = gridSizeForShadows / 2;
      light.shadow.camera.bottom = -gridSizeForShadows / 2;
      light.position.set(position[0], position[1], position[2]);
      light.shadow.camera.near = 200;
      light.shadow.camera.far = this.camera.far;
      light.shadow.camera.fov = 50;
      light.shadow.bias = 0;
      light.shadow.mapSize.width = 2048;
      light.shadow.mapSize.height = 2048;
      
      this.scene.add(light);
      this.directionalLights.push(light);
    }

    // Luce ambiente
    this.ambientLight = new THREE.AmbientLight(0x5A5A5A); // soft white light
    this.scene.add(this.ambientLight);

    // Luce stabile che segue la camera
    this.steadyLight = new THREE.DirectionalLight(0xffffff, 0.3);
    this.steadyLight.position.copy(this.camera.position);
    this.scene.add(this.steadyLight);

    // Crea controlli orbit
    if(typeof THREE.OrbitControls !== 'undefined') {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = false;
      this.controls.dampingFactor = 1;
      this.controls.enableZoom = true;
      this.controls.enableKeys = false;
      
      var self = this;
      this.controls.addEventListener('change', function() {
        self.render();
      });
    } else {
      console.warn('Preview3D: THREE.OrbitControls non disponibile');
    }

    // Avvia render loop
    this.startRenderLoop();

    return true;
  };

  Preview3D.prototype.startRenderLoop = function() {
    var self = this;
    var renderLoop = function() {
      self.animationFrame = requestAnimationFrame(renderLoop);
      
      // Aggiorna posizione luce stabile (come in freehand)
      if(self.steadyLight && self.camera) {
        self.steadyLight.position.copy(self.camera.position);
      }
      
      // Render (i controlli vengono aggiornati solo su change event, come in freehand)
      self.render();
    };
    
    renderLoop();
  };

  Preview3D.prototype.stopRenderLoop = function() {
    if(this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  };

  Preview3D.prototype.render = function() {
    if(this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
      
      // Chiama callback se presente
      if(this.onRender && typeof this.onRender === 'function') {
        this.onRender();
      }
    }
  };

  Preview3D.prototype.addMesh = function(mesh) {
    if(this.scene && mesh) {
      this.scene.add(mesh);
      return true;
    }
    return false;
  };

  Preview3D.prototype.removeMesh = function(mesh) {
    if(this.scene && mesh) {
      this.scene.remove(mesh);
      return true;
    }
    return false;
  };

  Preview3D.prototype.removeAllMeshes = function() {
    if(!this.scene) return;
    
    // Salva i piani immagine di sfondo prima di rimuovere le mesh
    var backgroundPlanes = [];
    for(var i = 0; i < this.scene.children.length; i++) {
      var child = this.scene.children[i];
      if(child.type === 'Mesh' && 
         (child.name === 'backgroundImagePlanePreview' || 
          child.name === 'backgroundImagePlaneVerticalPreview')) {
        backgroundPlanes.push(child);
      }
    }
    
    var meshes = this.scene.children.filter(function(child) {
      // Escludi i piani immagine di sfondo e altri oggetti non-mesh
      return child.type === 'Mesh' && 
             child.name !== 'backgroundImagePlanePreview' && 
             child.name !== 'backgroundImagePlaneVerticalPreview';
    });
    
    var self = this;
    meshes.forEach(function(mesh) {
      self.scene.remove(mesh);
      if(mesh.geometry) mesh.geometry.dispose();
      if(mesh.material) {
        if(Array.isArray(mesh.material)) {
          mesh.material.forEach(function(mat) { mat.dispose(); });
        } else {
          mesh.material.dispose();
        }
      }
    });
    
    // Riaggiungi i piani immagine di sfondo se erano stati rimossi accidentalmente
    var self = this;
    backgroundPlanes.forEach(function(plane) {
      var isInScene = false;
      for(var i = 0; i < self.scene.children.length; i++) {
        if(self.scene.children[i] === plane) {
          isInScene = true;
          break;
        }
      }
      if(!isInScene) {
        self.scene.add(plane);
      }
    });
  };

  Preview3D.prototype.setCameraPosition = function(x, y, z) {
    if(this.camera) {
      this.camera.position.set(x, y, z);
      if(this.controls) {
        this.controls.update();
      }
      this.render();
    }
  };

  Preview3D.prototype.lookAt = function(x, y, z) {
    if(this.camera) {
      this.camera.lookAt(new THREE.Vector3(x, y, z));
      if(this.controls) {
        this.controls.target.set(x, y, z);
        this.controls.update();
      }
      this.render();
    }
  };

  Preview3D.prototype.fitToMesh = function(mesh) {
    if(!this.scene || !mesh || !this.camera) return;
    
    // Calcola bounding box
    var box = new THREE.Box3().setFromObject(mesh);
    if(box.isEmpty()) return;
    
    var center = new THREE.Vector3();
    box.getCenter(center);
    
    var size = new THREE.Vector3();
    box.getSize(size);
    
    var maxDim = Math.max(size.x, size.y, size.z);
    if(maxDim < 0.1) {
      maxDim = 100;
    }
    
    var distance = maxDim * 2.5;
    
    // Posiziona camera
    this.camera.position.set(distance, distance, distance);
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();
    
    if(this.controls) {
      this.controls.target.copy(center);
      this.controls.update();
    }
    
    // Aggiorna luci direzionali
    this.directionalLights.forEach(function(light) {
      if(light.type === 'DirectionalLight') {
        light.position.set(distance, distance, distance);
      }
    });
    
    this.render();
  };

  Preview3D.prototype.resetCamera = function() {
    if(this.controls) {
      this.controls.reset();
    } else if(this.camera) {
      this.camera.position.set(0, 130, 130);
      this.camera.lookAt(new THREE.Vector3(0, 0, 0));
      this.camera.updateProjectionMatrix();
      this.render();
    }
  };

  Preview3D.prototype.zoom = function(direction, target) {
    if(this.camera) {
      if(target) this.camera.position.sub(target);
      this.camera.position.multiplyScalar(direction === '+' ? 0.9 : 1.1);
      if(target) this.camera.position.add(target);
      this.camera.updateProjectionMatrix();
      if(this.controls) {
        this.controls.update();
      }
      this.render();
    }
  };

  Preview3D.prototype.getScene = function() {
    return this.scene;
  };

  Preview3D.prototype.getCamera = function() {
    return this.camera;
  };

  Preview3D.prototype.getRenderer = function() {
    return this.renderer;
  };

  Preview3D.prototype.getControls = function() {
    return this.controls;
  };

  Preview3D.prototype.getGridHelper = function() {
    return this.gridHelper;
  };

  Preview3D.prototype.getMaxHeightPlane = function() {
    return this.maxHeightPlane;
  };

  Preview3D.prototype.resizeCanvas = function() {
    if(!this.container || !this.renderer || !this.camera) return;
    
    // Ottieni le nuove dimensioni del container in modo accurato
    var containerRect = this.container[0].getBoundingClientRect();
    var newWidth = Math.floor(containerRect.width);
    var newHeight = Math.floor(containerRect.height);
    
    // Fallback a width()/height() se getBoundingClientRect non è disponibile
    if(newWidth <= 0 || newHeight <= 0) {
      newWidth = this.container.width();
      newHeight = this.container.height();
    }
    
    // Evita dimensioni zero o invalide
    if(newWidth <= 0 || newHeight <= 0) {
      return;
    }
    
    // Aggiorna aspect ratio della camera
    this.camera.aspect = newWidth / newHeight;
    this.camera.updateProjectionMatrix();
    
    // Aggiorna dimensioni del renderer
    this.renderer.setSize(newWidth, newHeight);
    
    // Aggiorna anche lo stile del canvas per evitare stretching
    if(this.renderer.domElement) {
      this.renderer.domElement.style.width = newWidth + 'px';
      this.renderer.domElement.style.height = newHeight + 'px';
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.boxSizing = 'border-box';
    }
    
    // Ridisegna
    this.render();
  };

  Preview3D.prototype.dispose = function() {
    this.stopRenderLoop();
    
    if(this.scene) {
      // Rimuovi tutti gli oggetti dalla scena
      while(this.scene.children.length > 0) {
        var child = this.scene.children[0];
        this.scene.remove(child);
        
        if(child.geometry) child.geometry.dispose();
        if(child.material) {
          if(Array.isArray(child.material)) {
            child.material.forEach(function(mat) { mat.dispose(); });
          } else {
            child.material.dispose();
          }
        }
      }
    }
    
    if(this.renderer) {
      this.renderer.dispose();
    }
    
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.gridHelper = null;
    this.ambientLight = null;
    this.steadyLight = null;
    this.directionalLights = [];
    this.container = null;
  };

  // Esponi globalmente
  if(typeof window !== 'undefined') {
    window.Preview3D = Preview3D;
  }
  if(typeof module !== 'undefined' && module.exports) {
    module.exports = Preview3D;
  }

})();

