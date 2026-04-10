/**
 * 3D Maze Game Engine
 * Features: loading screen, live timer, leaderboard, themes,
 * difficulty presets, settings persistence, minimap, audio, accessibility.
 */
import * as THREE from 'three';
import { MeshLine, MeshLineMaterial } from './THREE.MeshLine.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FlyPointerLockControls } from './controls.js';
import * as maze from './maze.js';
import { storageGetItem, storageSetItem } from './storage.js';
import DustEffect from './dust.js';
import TrailEffect from './trail.js';
import sampleUniformSphere from './sampleUniformSphere.js';
import CompassManager from './compassManager.js';
import AudioManager from './audio.js';
import Minimap from './minimap.js';

// ── Theme System ───────────────────────────────────────────────────

const THEMES = {
    default: {
        name: 'Default',
        background: 0x000000,
        ambientColor: 0x808080,
        pointLightColor: 0xffffff,
        wallMaterial: { vertexColors: true },
        darkMaterial: { color: 'hsl(0, 0%, 10%)' },
        fogColor: null,
    },
    neon: {
        name: 'Neon',
        background: 0x050510,
        ambientColor: 0x222244,
        pointLightColor: 0xaa88ff,
        wallMaterial: { vertexColors: true, emissiveIntensity: 0.1 },
        darkMaterial: { color: 'hsl(260, 50%, 5%)' },
        fogColor: 0x050510,
    },
    ocean: {
        name: 'Ocean',
        background: 0x001122,
        ambientColor: 0x224466,
        pointLightColor: 0x88ccff,
        wallMaterial: { vertexColors: true },
        darkMaterial: { color: 'hsl(200, 40%, 8%)' },
        fogColor: 0x001122,
    },
    sunset: {
        name: 'Sunset',
        background: 0x1a0a00,
        ambientColor: 0x664422,
        pointLightColor: 0xffaa44,
        wallMaterial: { vertexColors: true },
        darkMaterial: { color: 'hsl(20, 50%, 6%)' },
        fogColor: 0x1a0a00,
    },
    monochrome: {
        name: 'Monochrome',
        background: 0x0a0a0a,
        ambientColor: 0x555555,
        pointLightColor: 0xcccccc,
        wallMaterial: { vertexColors: true },
        darkMaterial: { color: 'hsl(0, 0%, 5%)' },
        fogColor: 0x0a0a0a,
    }
};

// ── Leaderboard ────────────────────────────────────────────────────

function getLeaderboard(size) {
    const key = `leaderboard_${size}`;
    const data = storageGetItem(key, '[]');
    try { return JSON.parse(data); } catch { return []; }
}

function saveToLeaderboard(size, timeSeconds) {
    const key = `leaderboard_${size}`;
    const board = getLeaderboard(size);
    board.push(timeSeconds);
    board.sort((a, b) => a - b);
    const top3 = board.slice(0, 3);
    storageSetItem(key, JSON.stringify(top3));
    return top3;
}

function formatTime(seconds) {
    if (seconds >= 60) {
        const minutes = Math.floor(seconds / 60);
        let secondString = (seconds % 60).toFixed(2);
        if (parseFloat(secondString) < 10) {
            secondString = `0${secondString}`;
        }
        return `${minutes}:${secondString}`;
    }
    return seconds.toFixed(2);
}

// ── State ──────────────────────────────────────────────────────────

let renderer;
let compassManager;
let audioManager;
let minimap;

// tutorial variables
let showTutorial = true;
let inTutorial = false;

// ui variables
let focusedMenu = null;

// basic objects
let fpsClock;
let timerStartMillis;
let timerRunning;

let scene;
let camera;

let tmpColor;

const PI_2 = Math.PI / 2;

// models
let blockGeometry;
let wallGeometry;

// materials
let dotSprite;
let wallMaterial;
let darkMaterial;

// lights (stored for theme switching)
let localLight;
let ambLight;

// controls
let controls;

// goal particles
const dotsPerGroup = 20;
let dotGroup;
let dotRotationAxes;
let dotPositionArrays;
let dotColorArrays;
let dotGeometries;
let dotTmpQuaternion;
let dotRotationAnim;

let tmpVector;

// maze variables
let mazeSize;
let mazeData;
let mazeGroup;
// checkpoints
let startedMaze;
let finishedMaze;
// save the positions of the entrance and exit of the maze
let startPos;
let segments;
let endPos;
// collisions
let mazePosNear;
let mazePosFar;
// history
let historyPositions;
let historyLineMaterial;
let historyLine;
let historyMesh;

let dust;
let trail;

// current theme
let currentTheme = 'default';

function dotGroupRandomize() {

    dotRotationAnim = 0;

    for ( let i = 0; i < 2; i++ ) {

        for (let k = 0; k < 20; k ++ ) {

            tmpColor.setHSL( Math.random(), 1.0, 0.75);

            dotColorArrays[i][ k*3 + 0 ] = tmpColor.r;
            dotColorArrays[i][ k*3 + 1 ] = tmpColor.g;
            dotColorArrays[i][ k*3 + 2 ] = tmpColor.b;

            const newPos = sampleUniformSphere();

            dotPositionArrays[i][ k*3 + 0 ] = newPos[0];
            dotPositionArrays[i][ k*3 + 1 ] = newPos[1];
            dotPositionArrays[i][ k*3 + 2 ] = newPos[2];

        }

        dotGeometries[i].attributes.position.needsUpdate = true;
        dotGeometries[i].attributes.color.needsUpdate = true;
        dotGeometries[i].computeBoundingSphere();

    }

}

function loadSavedVariables()
{
    const lastMazeCompletionDate = Number(storageGetItem('lastMazeCompletionDate', '0'));
    // show tutorial if more than 30 days have passed since the last maze completion
    showTutorial = (Date.now() - lastMazeCompletionDate) > (1000 * 60 * 60 * 24 * 30);

    // Restore settings
    currentTheme = storageGetItem('theme', 'default');
    mazeSize = parseInt(storageGetItem('lastMazeSize', '3'));
}

function showLoadingScreen() {
    const el = document.getElementById('loading-screen');
    if (el) el.classList.remove('hide');
}

function hideLoadingScreen() {
    const el = document.getElementById('loading-screen');
    if (el) {
        el.style.opacity = '0';
        setTimeout(() => el.classList.add('hide'), 500);
    }
}

function init() {

    loadSavedVariables();
    showLoadingScreen();

    renderer = new THREE.WebGLRenderer( { antialias: true, powerPreference: "high-performance" } );
    renderer.setPixelRatio( Math.min(window.devicePixelRatio, 2) );
    renderer.setSize( window.innerWidth, window.innerHeight );
    renderer.domElement.id = "mainCanvas";
    document.body.appendChild( renderer.domElement );

    // Audio
    audioManager = new AudioManager();

    // Minimap
    minimap = new Minimap('minimap-canvas');

    // add 3d compass
    compassManager = new CompassManager();
    compassManager.renderer.setPixelRatio( renderer.getPixelRatio() );

    // setup basic objects
    fpsClock = new THREE.Clock();
    timerStartMillis = 0;
    timerRunning = false;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera( 75, window.innerWidth / window.innerHeight, 0.1, 1000 );
    camera.position.set( maze.getOffset(1), maze.getOffset(1), maze.getOffset(-2));

    tmpColor = new THREE.Color();

    // load models
    blockGeometry = new THREE.InstancedBufferGeometry();
    THREE.BufferGeometry.prototype.copy.call( blockGeometry, new THREE.BoxGeometry() );
    const loader = new GLTFLoader();
    wallGeometry = new THREE.InstancedBufferGeometry();

    const wallLoadPromise = new Promise((resolve, reject) => {
        loader.load( 'models/wall.glb', function ( gltf ) {
            const modelWall = gltf.scene.getObjectByName('wall');
            THREE.BufferGeometry.prototype.copy.call(wallGeometry, modelWall.geometry);
            resolve();
        }, undefined, function ( error ) {
            console.error( error );
            reject(error);
        } );
    });

    // load texture
    dotSprite = new THREE.TextureLoader().load( 'textures/dot.png' );

    // materials
    wallMaterial = new THREE.MeshLambertMaterial( { vertexColors: true } );
    darkMaterial = new THREE.MeshPhongMaterial( {color: 'hsl(0, 0%, 10%)'} );

    // set up lights
    localLight = new THREE.PointLight( 0xffffff, 5, 0, 0.2 );
    camera.add( localLight );
    scene.add( camera );
    ambLight = new THREE.AmbientLight( 0x808080 );
    scene.add( ambLight );

    // init controls
    if (isMobile) {
        document.body.classList.add('formfactor-non-desktop');
    }
    controls = new FlyPointerLockControls(camera, renderer.domElement);
    controls.movementSpeed = maze.majorWidth;
    controls.rollSpeed = 1;
    document.querySelector('#blocker').addEventListener('click', (event) => {
        menuLockControls();
    });
    document.querySelector('#blocker').addEventListener('onTouch', (event) => {
        menuLockControls();
    });
    controls.addEventListener( 'lock', function() {
        document.querySelector('#blocker').classList.add('hide');
        if (!timerRunning) {
            timerRunning = true;
            timerStartMillis = Date.now();
        }

        // Init audio on first user interaction
        audioManager.init();
        audioManager.resume();
        audioManager.startAmbient();
    } );
    controls.addEventListener( 'unlock', function() {
        document.querySelector('#blocker').classList.remove('hide');

        // determine if the pause menu should be shown
        if (!finishedMaze && focusedMenu.id != 'menu-daily-intro' && !inTutorial)
        {
            updateFocusedMenu('#menu-pause')
        }

        updateMenuCentering();
    } );
    // P key listener
    document.addEventListener('keydown', (event) => {
        if (event.code == 'KeyP' && controls.isLocked)
        {
            controls.disableLock(new Event(''));
        }
        // M key toggles minimap
        if (event.code == 'KeyM' && controls.isLocked)
        {
            minimap.toggle();
        }
    });
    // change end text for Mac
    if (navigator.userAgent.indexOf('Mac OS X') != -1)
    {
        document.querySelectorAll('.os-not-mac').forEach((e => {
            e.classList.add('hide');
        }));
        document.querySelectorAll('.os-mac').forEach((e => {
            e.classList.remove('hide');
        }));
    }

    // goal particles
    dotGroup = new THREE.Group();
    dotRotationAxes = [
        new THREE.Vector3(0.75, 0, 0.5).normalize(),
        new THREE.Vector3(0.75, 1, 0.5).normalize()
    ];
    dotPositionArrays = [
        new Float32Array( 3 * dotsPerGroup ),
        new Float32Array( 3 * dotsPerGroup )
    ];
    dotColorArrays = [
        new Float32Array( 3 * dotsPerGroup ),
        new Float32Array( 3 * dotsPerGroup )
    ];
    dotGeometries = [
        new THREE.BufferGeometry(),
        new THREE.BufferGeometry()
    ];

    for (let i = 0; i < 2; i++) {
        dotGeometries[i].setAttribute( 'position', new THREE.BufferAttribute( dotPositionArrays[i], 3 ) );
        dotGeometries[i].setAttribute( 'color', new THREE.BufferAttribute( dotColorArrays[i], 3 ) );
    }

    const dotMaterials = [
        new THREE.PointsMaterial( { size: maze.minorWidth * 5, map: dotSprite, transparent: true, alphaTest: 0.8, vertexColors: true } ),
        new THREE.PointsMaterial( { size: maze.minorWidth * 2, map: dotSprite, transparent: true, alphaTest: 0.8, vertexColors: true } )
    ];
    const dots = [
        new THREE.Points( dotGeometries[0], dotMaterials[0] ),
        new THREE.Points( dotGeometries[1], dotMaterials[1] )
    ];
    dotGroup.add( ...dots );
    dotTmpQuaternion = new THREE.Quaternion();
    dotRotationAnim = 0;

    scene.add( dotGroup );

    tmpVector = new THREE.Vector3();

    // dust effect
    dust = new DustEffect({
        count: 2000,
        spawnRadius: maze.majorWidth * 5,
        map: dotSprite,
        size: 0.025
    });
    dust.followObject(camera);
    dust.addTo(scene);  

    // trail effect
    trail = new TrailEffect({
        count: 1000,
        map: dotSprite,
        size: window.innerHeight / 25,
        collisionDistance: collisionDistance
    });
    trail.followObject(camera);
    trail.addTo(scene);
    
    compassManager.followObject(camera);

    // maze variables
    mazeData = null;
    mazeGroup = new THREE.Group();
    scene.add( mazeGroup );
    // checkpoints
    startedMaze = false;
    finishedMaze = false;
    // save the positions of the entrance and exit of the maze
    startPos = new THREE.Vector3( maze.getOffset(1), maze.getOffset(1), maze.getOffset(1) );
    segments = mazeSize * 2 - 0.5;
    endPos = new THREE.Vector3();
    // collisions
    mazePosNear = null; // closer to 0,0,0 (-)
    mazePosFar = null;
    // history
    historyPositions = [];
    historyLineMaterial = new MeshLineMaterial( {
        useMap: true,
        map: dotSprite,
		opacity: 1,
		resolution: new THREE.Vector2( window.innerWidth, window.innerHeight ),
		sizeAttenuation: true,
		lineWidth: 0.01,
        vertexColors: true
	});
    historyLine = new MeshLine(); // this is a geometry;

    historyMesh = new THREE.Mesh(historyLine, historyLineMaterial);
    scene.add( historyMesh );

    // setup window resize handlers
    window.addEventListener( 'resize', onWindowResize, false );
    window.addEventListener( 'orientationchange', onWindowResize, false );

    // init UI
    focusedMenu = document.querySelector('#menu-intro');
    updateUIDeviceRotation();

    updateMenuCentering();

    // Apply saved theme
    applyTheme(currentTheme);

    // Restore saved settings
    const savedFixedCamera = storageGetItem('fixedCamera', 'true');
    const fixedCameraCheckbox = document.getElementById('setting-fixed-camera');
    if (fixedCameraCheckbox) {
        fixedCameraCheckbox.checked = savedFixedCamera === 'true';
    }

    // Set saved maze size on sliders
    const savedSize = parseInt(storageGetItem('lastMazeSize', '3'));
    document.getElementById('newMazeSizeSlider').value = savedSize;
    document.getElementById('newMazeSizeSpan').innerHTML = savedSize;
    document.getElementById('menu-new-maze-size-slider').value = savedSize;
    document.getElementById('menu-new-maze-size-span').innerHTML = savedSize;

    // Set saved volume
    const savedVolume = parseFloat(storageGetItem('audioVolume', '0.5'));
    const savedMuted = storageGetItem('audioMuted', 'false') === 'true';
    audioManager._volume = savedVolume;
    audioManager._muted = savedMuted;
    const volumeSlider = document.getElementById('volume-slider');
    if (volumeSlider) volumeSlider.value = Math.round(savedVolume * 100);
    const muteBtn = document.getElementById('mute-btn');
    if (muteBtn) muteBtn.textContent = savedMuted ? '🔇 Unmute' : '🔊 Mute';

    // Set saved theme dropdown
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) themeSelect.value = currentTheme;

    // Wait for models to load, then build maze and hide loading screen
    Promise.all([wallLoadPromise, compassManager.loadPromise]).then(() => {
        buildMaze();
        hideLoadingScreen();
    }).catch((err) => {
        console.error('Failed to load models:', err);
        hideLoadingScreen();
    });

    // ── Wire up event handlers (moved from inline HTML) ────────

    // Options panel toggle
    document.getElementById('options-toggle-btn').addEventListener('click', () => {
        document.getElementById('options-body').classList.toggle('hide');
    });

    // Size sliders
    document.getElementById('newMazeSizeSlider').addEventListener('input', function() {
        document.getElementById('newMazeSizeSpan').innerHTML = this.value;
    });
    document.getElementById('menu-new-maze-size-slider').addEventListener('input', function() {
        document.getElementById('menu-new-maze-size-span').innerHTML = this.value;
    });

    // Build maze button (options panel)
    document.getElementById('mazeBuildButton').addEventListener('click', () => {
        buildMazeAndUpdateUI( document.getElementById('newMazeSizeSlider').value );
    });

    // New maze button (completion screen)
    document.getElementById('menu-new-maze-button').addEventListener('click', () => {
        buildMazeAndUpdateUI( document.getElementById('menu-new-maze-size-slider').value );
        menuLockControls();
    });

    // Fixed camera toggle
    document.getElementById('setting-fixed-camera').addEventListener('change', (event) => {
        controls.setGimbalLocked( event.target.checked );
        storageSetItem('fixedCamera', event.target.checked);
    });

    // Theme selector
    document.getElementById('theme-select').addEventListener('change', (event) => {
        applyTheme(event.target.value);
    });

    // Difficulty preset buttons
    document.getElementById('diff-easy').addEventListener('click', () => setDifficulty(3));
    document.getElementById('diff-medium').addEventListener('click', () => setDifficulty(6));
    document.getElementById('diff-hard').addEventListener('click', () => setDifficulty(10));

    // Volume slider
    document.getElementById('volume-slider').addEventListener('input', function() {
        audioManager.volume = this.value / 100;
        storageSetItem('audioVolume', audioManager.volume);
    });

    // Mute button
    document.getElementById('mute-btn').addEventListener('click', () => {
        const isMuted = audioManager.toggleMute();
        document.getElementById('mute-btn').textContent = isMuted ? '🔇 Unmute' : '🔊 Mute';
        storageSetItem('audioMuted', isMuted);
    });

    // Completion message tap (mobile) — moved from inline
    document.getElementById('completionMessage').addEventListener('click', () => {
        if (finishedMaze) {
            controls.disableLock(new Event(''));
        }
    });

    window.addEventListener('beforeunload', () => {});
}

// ── Theme Application ──────────────────────────────────────────────

function applyTheme(themeId) {
    const theme = THEMES[themeId];
    if (!theme) return;

    currentTheme = themeId;
    storageSetItem('theme', themeId);

    // Background
    renderer.setClearColor(theme.background, 1);

    // Lights
    if (localLight) localLight.color.setHex(theme.pointLightColor);
    if (ambLight) ambLight.color.setHex(theme.ambientColor);

    // Fog
    if (theme.fogColor !== null) {
        scene.fog = new THREE.FogExp2(theme.fogColor, 0.04);
    } else {
        scene.fog = null;
    }

    // Dark material
    if (darkMaterial) {
        darkMaterial.color.setStyle(theme.darkMaterial.color);
    }
}

// ── Difficulty Presets ──────────────────────────────────────────────

function setDifficulty(size) {
    // Update both sliders
    document.getElementById('menu-new-maze-size-slider').value = size;
    document.getElementById('menu-new-maze-size-span').innerHTML = size;
    document.getElementById('newMazeSizeSlider').value = size;
    document.getElementById('newMazeSizeSpan').innerHTML = size;

    buildMazeAndUpdateUI(size);
    menuLockControls();
}

function buildMaze(size=mazeSize) {
    mazeSize = size;
    storageSetItem('lastMazeSize', mazeSize);

    startedMaze = false;
    finishedMaze = false;

    mazePosNear = null;
    mazePosFar = null;

    segments = mazeSize * 2 - 1;
    endPos.set( maze.getOffset(segments), maze.getOffset(segments), maze.getOffset(segments + 2) );
    compassManager.setEndPos( endPos );

    dotGroup.position.copy( endPos );
    dotGroupRandomize();

    camera.position.set( maze.getOffset(1), maze.getOffset(1), maze.getOffset(-2));
    camera.lookAt(maze.getOffset(1), maze.getOffset(1), 0);

    historyPositions = [];
    historyLine.geometry.dispose();
    historyMesh.visible = false;

    dust.respawnAllParticles();
    trail.reset();

    mazeGroup.remove(...mazeGroup.children);

    const dummyWall = new THREE.Object3D;
    const wallMatrices = [];
    const wallColors = [];
    const blockMatrices = [];

    mazeData = maze.generateMaze(mazeSize);

    // Initialize minimap
    if (minimap) {
        minimap.setMaze(mazeData);
    }

    for (let i = 0; i < mazeData.collision_map.length; i++) {
        for (let j = 0; j < mazeData.collision_map[i].length; j++) {
            for (let k = 0; k < mazeData.collision_map[i][j].length; k++) {
                if (    !mazeData.collision_map[i][j][k] ||
                        (i!=0 && i!=mazeData.bounds[0]*2 && j!=0 && j!=mazeData.bounds[1]*2 && k!=0 && k!=mazeData.bounds[2]*2 && // if we're inside...
                            i%2==0 && j%2==0 && k%2==0)) // don't create unseen blocks
                    continue;

                const iWidth = maze.getWidth(i);
                const jWidth = maze.getWidth(j);
                const kWidth = maze.getWidth(k);

                // only large walls get color
                let colorful = false;
                if (iWidth + jWidth + kWidth >= 2 * maze.majorWidth + maze.minorWidth)
                    colorful = true;

                if (colorful) {
                    dummyWall.scale.set( maze.majorWidth, maze.minorWidth, maze.majorWidth );
                    dummyWall.position.set( maze.getOffset(i), maze.getOffset(j), maze.getOffset(k) );

                    // rotate appropriately
                    if (iWidth == maze.minorWidth) {
                        dummyWall.rotation.z = PI_2;
                    } else if (kWidth == maze.minorWidth) {
                        dummyWall.rotation.x = PI_2;
                    }

                    dummyWall.updateMatrix();

                    dummyWall.rotation.set(0,0,0);

                    wallMatrices.push( dummyWall.matrix.clone() );

                    wallColors.push(
                        0.05 + 0.9 * (i-1)/(mazeData.segments[0]),
                        0.05 + 0.9 * (j-1)/(mazeData.segments[1]),
                        0.05 + 0.9 * (k-1)/(mazeData.segments[2])
                    );

                } else {
                    dummyWall.scale.set( iWidth, jWidth, kWidth );
                    dummyWall.position.set( maze.getOffset(i), maze.getOffset(j), maze.getOffset(k) );

                    dummyWall.updateMatrix();

                    blockMatrices.push( dummyWall.matrix.clone() );
                }
            }
        }
    }

    wallGeometry.setAttribute( 'color', new THREE.InstancedBufferAttribute( new Float32Array( wallColors ), 3 ) );
    const wallInstancedMesh = new THREE.InstancedMesh( wallGeometry, wallMaterial, wallMatrices.length );
    let idx = 0;
    wallMatrices.forEach((mat) => wallInstancedMesh.setMatrixAt( idx++, mat ) );
    wallInstancedMesh.needsUpdate = true;

    mazeGroup.add( wallInstancedMesh );

    const blockInstanceMesh = new THREE.InstancedMesh( blockGeometry, darkMaterial, blockMatrices.length );
    idx = 0;
    blockMatrices.forEach((mat) => blockInstanceMesh.setMatrixAt( idx++, mat ) );
    blockInstanceMesh.needsUpdate = true;

    mazeGroup.add( blockInstanceMesh );

    timerRunning = false;

}

const collisionDistance = 0.25;
const axesMap = {x: 0, y: 1, z: 2};
function checkCollisionOnAxis(majorAxis, othA0, othA1, mazePosRelevant, newMazePosRelevant, mazePosOther, sign) {
    const min0 = Math.min(mazePosRelevant[othA0], mazePosOther[othA0]);
    const max0 = Math.max(mazePosRelevant[othA0], mazePosOther[othA0]);
    const min1 = Math.min(mazePosRelevant[othA1], mazePosOther[othA1]);
    const max1 = Math.max(mazePosRelevant[othA1], mazePosOther[othA1]);

    let collided = false;
    const colAx = mazePosRelevant[majorAxis] + sign;
    // solution for reading into maze xyz in correct order
    const indices = Array(3);
    indices[axesMap[majorAxis]] = colAx;
    function getMazeData(idx0, idx1) {
        indices[axesMap[othA0]] = idx0;
        indices[axesMap[othA1]] = idx1;
        return mazeData.collision_map[indices[0]][indices[1]][indices[2]];
    }
    // check for collisions on orthogonal axes
    for (let i = Math.max(min0, 0); i <= Math.min(mazeData.bounds[axesMap[othA0]]*2, max0); i++) {
        for (let j = Math.max(min1, 0); j <= Math.min(mazeData.bounds[axesMap[othA1]]*2, max1); j++) {
            if (colAx >= 0 && colAx <= mazeData.bounds[axesMap[majorAxis]]*2 && getMazeData(i, j)) {
                collided = true;
                break;
            }
        }
        if (collided)
            break;
    }
    if (collided) {
        camera.position[majorAxis] = maze.getOffset(mazePosRelevant[majorAxis]+sign) - sign * (collisionDistance + maze.minorWidth/2);
        newMazePosRelevant[majorAxis] = mazePosRelevant[majorAxis];
    } else {
        mazePosRelevant[majorAxis] += sign;
    }
}
function collisionUpdate() {
    const nearPos = new THREE.Vector3();
    nearPos.copy(camera.position);
    nearPos.addScalar(-collisionDistance);
    const farPos = new THREE.Vector3();
    farPos.copy(camera.position);
    farPos.addScalar(collisionDistance);
    const newMazePosNear = maze.getMazePos(nearPos);
    const newMazePosFar = maze.getMazePos(farPos);

    // initialize (only happens at start)
    if (mazePosNear == null && mazePosFar == null) {
        mazePosNear = newMazePosNear;
        mazePosFar = newMazePosFar;
    }

    // actual collision checking goes here
    if (newMazePosNear.distanceToSquared(mazePosNear) != 0) {
        if (newMazePosNear.x - mazePosNear.x < 0) {
            checkCollisionOnAxis('x', 'y', 'z', mazePosNear, newMazePosNear, mazePosFar, -1);
        }
        if (newMazePosNear.y - mazePosNear.y < 0) {
            checkCollisionOnAxis('y', 'x', 'z', mazePosNear, newMazePosNear, mazePosFar, -1);
        }
        if (newMazePosNear.z - mazePosNear.z < 0) {
            checkCollisionOnAxis('z', 'y', 'x', mazePosNear, newMazePosNear, mazePosFar, -1);
        }
    }
    if (newMazePosFar.distanceToSquared(mazePosFar) != 0) {
        if (newMazePosFar.x - mazePosFar.x > 0) {
            checkCollisionOnAxis('x', 'y', 'z', mazePosFar, newMazePosFar, mazePosNear, 1);
        }
        if (newMazePosFar.y - mazePosFar.y > 0) {
            checkCollisionOnAxis('y', 'x', 'z', mazePosFar, newMazePosFar, mazePosNear, 1);
        }
        if (newMazePosFar.z - mazePosFar.z > 0) {
            checkCollisionOnAxis('z', 'y', 'x', mazePosFar, newMazePosFar, mazePosNear, 1);
        }
    }

    mazePosNear = newMazePosNear;
    mazePosFar = newMazePosFar;

    // check for maze completion
    if (mazePosFar.z == -1 && startedMaze) {
        startedMaze = false;
    } else if (!startedMaze && mazePosFar.z == 1 && mazePosFar.x == 1 && mazePosFar.y == 1) {
        startedMaze = true;
    } else if (!finishedMaze && startedMaze && mazePosFar.z == mazeData.bounds[2] * 2 + 1) {
        onMazeCompletion();
    }
}

function updateFocusedMenu(newFocusedMenuSelector = null)
{
    if (newFocusedMenuSelector != null)
        focusedMenu = document.querySelector(newFocusedMenuSelector);

    document.querySelectorAll('.focusable-menu').forEach((e => {
        e.classList.add('hide');
    }));

    if (!document.querySelector('#menu-rotate-phone').classList.contains('hide'))
        return;

    focusedMenu.classList.remove('hide');
}

function onMazeCompletion()
{
    finishedMaze = true;
    document.querySelector('#completionMessage').classList.remove('hide');

    // switch menu screens
    updateFocusedMenu('#menu-new-maze');
    document.querySelector('#options-body').classList.add('hide');

    const seconds = ( (Date.now() - timerStartMillis) / 1000);
    const timeString = formatTime(seconds);

    document.querySelector('#mazeTimeSpan').textContent = timeString;
    document.querySelector('#mazeCompSizeSpan').textContent = mazeData.size_string;

    // Play completion sound
    audioManager.playCompletionFanfare();

    // Save to leaderboard
    const top3 = saveToLeaderboard(mazeData.size_string, parseFloat(seconds.toFixed(2)));
    updateLeaderboardUI(top3);

    // build history
    const historyVerts = new Float32Array( 3 * historyPositions.length );
    const historyCols  = new Float32Array( 6 * historyPositions.length );

    for (let i = 0; i < historyPositions.length; i++)
    {
        historyVerts[i*3 + 0] = historyPositions[i].x;
        historyVerts[i*3 + 1] = historyPositions[i].y;
        historyVerts[i*3 + 2] = historyPositions[i].z;

        tmpColor.setHSL( i / historyPositions.length, 1.0, 0.75);

        historyCols[ i*6 + 0 ] = tmpColor.r;
        historyCols[ i*6 + 1 ] = tmpColor.g;
        historyCols[ i*6 + 2 ] = tmpColor.b;
        historyCols[ i*6 + 0+3 ] = tmpColor.r;
        historyCols[ i*6 + 1+3 ] = tmpColor.g;
        historyCols[ i*6 + 2+3 ] = tmpColor.b;
    }

    historyLine.setPoints(historyVerts);
    historyLine.setAttribute( 'color',    new THREE.BufferAttribute( historyCols,  3 ) );

    historyMesh.visible = true;

    // complete tutorial
    resetTutorial(true);
    storageSetItem('lastMazeCompletionDate', Date.now());
}

function updateLeaderboardUI(top3) {
    const container = document.getElementById('leaderboard-list');
    if (!container) return;

    container.innerHTML = '';
    if (top3.length === 0) {
        container.innerHTML = '<span style="opacity:0.5">No times yet</span>';
        return;
    }
    top3.forEach((time, i) => {
        const medal = ['🥇', '🥈', '🥉'][i] || '';
        const div = document.createElement('div');
        div.textContent = `${medal} ${formatTime(time)}`;
        container.appendChild(div);
    });
}

function onWindowResize() {

    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize( window.innerWidth, window.innerHeight );

    updateUIDeviceRotation();

    updateMenuCentering();
}

// returns false if the device is in portrait and has a screen ratio steeper than 4:3
function isValidMobileAspectRatio()
{
    return window.innerWidth * 3.95 / 3.0 > window.innerHeight;
}

function updateUIDeviceRotation()
{
    // if mobile and the aspect ratio is steeper than 4:3, require the user to rotate the phone
    if (isMobile && !isValidMobileAspectRatio())
    {
        if (controls.isLocked)
        {
            controls.disableLock(new Event(''));
        }

        focusedMenu.classList.add('hide');
        document.querySelector('#menu-rotate-phone').classList.remove('hide');
    }
    // if the rotation hint is showing and the user has rotated, restore the menu
    else if (!document.querySelector('#menu-rotate-phone').classList.contains('hide'))
    {
        document.querySelector('#menu-rotate-phone').classList.add('hide');
        updateFocusedMenu();
    }
}

// Live timer update
function updateLiveTimer() {
    if (!timerRunning || finishedMaze) return;
    const elapsed = (Date.now() - timerStartMillis) / 1000;
    const timerEl = document.getElementById('live-timer');
    if (timerEl) {
        timerEl.textContent = formatTime(elapsed);
        timerEl.classList.remove('hide');
    }
}

const animate = function () {
    const delta = Math.min(fpsClock.getDelta(), 0.1);

    requestAnimationFrame( animate );

    controls.update(delta);
    dust.update(delta);
    trail.update(delta);
    compassManager.update();

    collisionUpdate();

    // Update minimap
    if (minimap && minimap.visible && mazeData) {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        minimap.update(camera.position, dir);
    }

    // Audio footsteps
    if (controls.isLocked) {
        audioManager.playFootstep(controls.isMoving());
    }

    // Live timer
    updateLiveTimer();

    if ( historyPositions.length == 0 || historyPositions[historyPositions.length - 1].distanceToSquared( camera.position ) > (0.1 * collisionDistance)**2 )
    {
        // add to history
        const newHistoryPosition = new THREE.Vector3();
        newHistoryPosition.copy(camera.position);
        historyPositions.push( newHistoryPosition );
    }


    // make the goal dots spin
    if (finishedMaze && dotRotationAnim < 1) {
        dotRotationAnim = Math.min(dotRotationAnim + delta*2, 1);
    }
    for (let i = 0; i < dotGroup.children.length; i++) {
        const mesh = dotGroup.children[i];
        dotTmpQuaternion.setFromAxisAngle( dotRotationAxes[i], (2.2 + i*0.4) * delta * (0.1 + dotRotationAnim * 0.9) );
        mesh.applyQuaternion( dotTmpQuaternion );
    }

    if (inTutorial)
    {
        handleTutorial();
    }

    renderer.render( scene, camera );
    compassManager.render();
    
};

init();

animate();

function buildMazeAndUpdateUI(size)
{
    buildMaze(size);

    audioManager.playNewMazeSound();

    document.querySelector('#completionMessage').classList.add('hide');
    document.querySelector('#menu-new-maze').classList.add('hide');
    // hide live timer
    const timerEl = document.getElementById('live-timer');
    if (timerEl) timerEl.classList.add('hide');

    // show the pause text if the intro has been cleared
    if (!showTutorial)
        updateFocusedMenu('#menu-intro');

    document.querySelector('#mazeSizeSpan').innerHTML = mazeSize;

    updateMenuCentering();

    resetTutorial();
}

function updateMenuCentering()
{
    const menu_title = document.querySelector('#menu-title');
    menu_title.classList.remove('hide');

    const menu_height = document.querySelector('#menu-body').offsetHeight;
    const menu_space_to_fit = document.querySelector('#blocker').offsetHeight;

    // if there is not enough room, hide the title
    if (menu_space_to_fit < menu_height)
    {
        menu_title.classList.add('hide');
    }

    document.querySelector('#blocker').classList.toggle('center-menu', menu_space_to_fit > menu_height);

    // if the new maze menu is showing, make sure the slider is visible
    if (!document.querySelector('#menu-new-maze').classList.contains('hide'))
    {
        document.querySelector('#menu-new-maze-size-slider').scrollIntoView();
    }
}

function menuLockControls()
{
    // do not allow locking on mobile when in portrait mode
    if (!isMobile || isValidMobileAspectRatio())
        controls.lock();

    if (showTutorial && !inTutorial)
    {
        initTutorial();
    }
}

function initTutorial()
{
    // show how to look
    document.querySelector('#touch-tutorial-look').classList.remove('hide');
    document.querySelector('#touch-tutorial-look').style.animationName = 'touch-tutorial-animation-look';

    document.querySelector('#computer-tutorial-look').classList.remove('hide');
    document.querySelector('#computer-tutorial-look').style.animationName = 'tutorial-text-fade-in';
    document.querySelector('#computer-tutorial-look').style.animationFillMode = 'forwards';

    inTutorial = true;
    tutorialData.state = 'look';
}

const tutorialData =
{
    state: 'look', // look, move, finalFadeout
    cameraPos: new THREE.Vector3(),
    lastLoggedTime: 0
}
function handleTutorial()
{
    switch (tutorialData.state)
    {
        case 'look':
        {
            // check if the user has moved the camera
            if (camera.getWorldDirection(tmpVector).z < 0.975)
            {
                tutorialData.state = 'move';
                tutorialData.cameraPos.copy(camera.position);

                document.querySelector('#touch-tutorial-look').classList.add('hide');
                document.querySelector('#touch-tutorial-look').style.animationName = '';
                document.querySelector('#touch-tutorial-move').classList.remove('hide');
                document.querySelector('#touch-tutorial-move').style.animationName = 'touch-tutorial-animation-move';

                document.querySelector('#computer-tutorial-look').style.animationName = 'tutorial-text-fade-out';
                document.querySelector('#computer-tutorial-look').style.animationFillMode = 'forwards';
                document.querySelector('#computer-tutorial-move').classList.remove('hide');
                document.querySelector('#computer-tutorial-move').style.animationName = 'tutorial-text-fade-in';
                document.querySelector('#computer-tutorial-move').style.animationFillMode = 'forwards';

            }
        }
        break;
        case 'move':
        {
            // check if the user has moved enough
            if (camera.position.distanceToSquared(tutorialData.cameraPos) > 4)
            {
                tutorialData.state = 'compass';
                tutorialData.lastLoggedTime = Date.now();

                document.querySelector('#touch-tutorial-move').classList.add('hide');
                document.querySelector('#touch-tutorial-move').style.animationName = '';

                document.querySelector('#computer-tutorial-move').style.animationName = 'tutorial-text-fade-out';
                document.querySelector('#computer-tutorial-move').style.animationFillMode = 'forwards';

                document.querySelector('#computer-tutorial-compass').classList.remove('hide');
                document.querySelector('#computer-tutorial-compass').style.animationName = 'tutorial-text-fade-in';
                document.querySelector('#computer-tutorial-compass').style.animationFillMode = 'forwards';

                document.querySelector('#compass-container').style.animationName = 'compass-tutorial-highlight';
            }
        }
        break;
        case 'compass':
        {
            // check if 6 seconds have passed
            if (Date.now() - tutorialData.lastLoggedTime > 6000)
            {
                tutorialData.state = 'finalFadeout';
                tutorialData.lastLoggedTime = Date.now();

                document.querySelector('#computer-tutorial-compass').style.animationName = 'tutorial-text-fade-out';
                document.querySelector('#computer-tutorial-compass').style.animationFillMode = 'forwards';
            }
        }
        break;
        case 'finalFadeout':
        {
            // check if 0.5 seconds have passed
            if (Date.now() - tutorialData.lastLoggedTime > 500)
            {
                // complete the tutorial
                resetTutorial(true);
            }
        }
        break;
    }
}
function resetTutorial(complete = false)
{
    if (complete)
    {
        showTutorial = false;
    }

    inTutorial = false;
    document.querySelectorAll('.tutorial-element').forEach(element => {
        element.classList.add('hide');
        element.style.animationName = '';
    });
    document.querySelector('#compass-container').style.animationName = '';
}
