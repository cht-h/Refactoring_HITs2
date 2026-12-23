const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createSandbox(sourceCode) {
  const elements = {};
  const makeEl = (id) => ({
    id,
    textContent: '',
    addEventListener: () => {},
  });

  ['status', 'length', 'points', 'clearButton'].forEach((id) => {
    elements[id] = makeEl(id);
  });

  const ctx2d = {
    clearRect: () => {},
    drawImage: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    stroke: () => {},
    strokeStyle: '',
    lineWidth: 0,
  };

  const canvas = {
    width: 800,
    height: 600,
    getContext: () => ctx2d,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    addEventListener: () => {},
  };
  elements.canvas = canvas;

  const sandbox = {
    console,
    Math,
    Set,
    Array,
    Promise,
    Number,
    Infinity,
    setTimeout,
    clearTimeout,
    document: {
      getElementById: (id) => elements[id] || makeEl(id),
      querySelector: () => ({ clientWidth: 800 }),
      addEventListener: () => {},
    },
    window: {
      innerHeight: 800,
      addEventListener: () => {},
    },
    Image: function Image() {
      this.src = '';
      this.onload = null;
    },
    __elements: elements,
    __canvas: canvas,
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(sourceCode, sandbox, { filename: 'task4.js' });

  const api = {
    sandbox,
    elements,
    canvas,
    run: (code) => vm.runInContext(code, sandbox),
    setPoints: (pts) => {
      vm.runInContext(`points = ${JSON.stringify(pts)};`, sandbox);
    },
    setBestLength: (v) => {
      vm.runInContext(`bestLength = ${v === Infinity ? 'Infinity' : JSON.stringify(v)};`, sandbox);
    },
    setBestPath: (p) => {
      vm.runInContext(`bestPath = ${JSON.stringify(p)};`, sandbox);
    },
    getBestLength: () => vm.runInContext('bestLength', sandbox),
    getBestPath: () => vm.runInContext('bestPath', sandbox),
    getIsRunning: () => vm.runInContext('isAlgorithmRunning', sandbox),
    getStatus: () => elements.status.textContent,
    getPointsCount: () => vm.runInContext('points.length', sandbox),
  };

  return api;
}

function instrument(api) {
  let drawPathCalls = 0;
  let sleepCalls = 0;

  api.run(`
    drawPath = function () { __onDrawPath(); };
    sleep = function () { __onSleep(); return Promise.resolve(); };
  `);

  api.sandbox.__onDrawPath = () => { drawPathCalls++; };
  api.sandbox.__onSleep = () => { sleepCalls++; };

  return {
    getDrawPathCalls: () => drawPathCalls,
    getSleepCalls: () => sleepCalls,
  };
}

function loadSource(fileName) {
  const full = path.join(__dirname, '..', 'task4', fileName);
  return fs.readFileSync(full, 'utf8');
}

module.exports = { createSandbox, instrument, loadSource };