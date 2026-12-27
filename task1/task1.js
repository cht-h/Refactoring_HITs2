const mapContainer = document.getElementById('mapContainer');
const mapSizeInput = document.getElementById('mapSize');
const generateMapButton = document.getElementById('generateMap');
const generateMazeButton = document.getElementById('generateMaze');
const setStartButton = document.getElementById('setStart');
const setEndButton = document.getElementById('setEnd');
const findPathButton = document.getElementById('findPath');
const clearMapButton = document.getElementById('clearMap');
const resultParagraph = document.getElementById('result');
const speedControl = document.getElementById('speedControl');

let mapSize = parseInt(mapSizeInput.value);
let map = [];
let animationSpeed = 100 - speedControl.value;
let animationInterval;
let isAnimating = false;

class Position {
    constructor(row, col) {
        this.row = row;
        this.col = col;
    }

    equals(other) {
        return this.row === other.row && this.col === other.col;
    }

    distanceTo(other) {
        return Math.abs(this.row - other.row) + Math.abs(this.col - other.col);
    }

    shifted(rowStep, colStep) {
        return new Position(this.row + rowStep, this.col + colStep);
    }
}

const getCell = position =>
    document.querySelector(`.cell[data-row="${position.row}"][data-col="${position.col}"]`);

class Markers {
    positions = { start: null, end: null };
    mode = null;

    choose(type) {
        if (isAnimating) return;
        this.mode = type;
        this.updateButtons();
    }

    place(position) {
        const type = this.mode;
        const other = this.positions[type === 'start' ? 'end' : 'start'];
        if (map[position.row][position.col] === 1) return;
        if (other && position.distanceTo(other) <= 1) return;

        const old = this.positions[type];
        if (old) getCell(old).classList.remove(type);

        this.positions[type] = position;
        this.mode = null;
        this.updateButtons();
        stopAnimation();
    }

    reset() {
        this.positions = { start: null, end: null };
        this.mode = null;
        this.updateButtons();
        resultParagraph.textContent = "";
    }

    render() {
        for (const [type, position] of Object.entries(this.positions)) {
            if (position) getCell(position).classList.add(type);
        }
    }

    has(position) {
        return Object.values(this.positions).some(p => p && p.equals(position));
    }

    updateButtons() {
        setStartButton.disabled = isAnimating || this.mode === 'start';
        setEndButton.disabled = isAnimating || this.mode === 'end';
    }
}

const markers = new Markers();

function generateMap(size) {
    stopAnimation();
    mapSize = size;
    map = [];
    mapContainer.innerHTML = '';
    mapContainer.style.gridTemplateColumns = `repeat(${size}, 1fr)`;

    for (let row = 0; row < size; row++) {
        map[row] = [];
        for (let col = 0; col < size; col++) {
            map[row][col] = 0;
            mapContainer.appendChild(createCell(new Position(row, col)));
        }
    }
}

function createCell(position) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.row = position.row;
    cell.dataset.col = position.col;

    cell.addEventListener('click', function (event) {
        if (event.target === cell) {
            cellClickHandler(event);
        }
    });

    cell.addEventListener('click', function (event) {
        if (event.target.closest('.path-arrow')) {
            event.stopPropagation();
            stopAnimation();
            map[position.row][position.col] = 1;
            cell.classList.add('wall');
            cell.classList.remove('path');
        }
    });

    return cell;
}

async function generateMaze(size) {
    stopAnimation();
    generateMap(size);

    for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
            map[row][col] = 1;
            getCell(new Position(row, col)).classList.add('wall');
        }
    }

    const start = new Position(
        Math.floor(Math.random() * Math.floor(size / 2)) * 2 + 1,
        Math.floor(Math.random() * Math.floor(size / 2)) * 2 + 1
    );

    const frontier = [{ position: start, parent: start }];
    map[start.row][start.col] = 0;
    getCell(start).classList.remove('wall');

    while (frontier.length > 0) {
        const { position, parent } = frontier.splice(Math.floor(Math.random() * frontier.length), 1)[0];

        if (map[position.row][position.col] === 1) {
            map[position.row][position.col] = 0;
            map[parent.row][parent.col] = 0;

            getCell(position).classList.remove('wall');
            getCell(parent).classList.remove('wall');

            await new Promise(resolve => setTimeout(resolve, 10));
        }

        [[-1, 0], [0, -1], [1, 0], [0, 1]].forEach(([rowStep, colStep]) => {
            const next = position.shifted(rowStep * 2, colStep * 2);
            const isInside = next.row >= 0 && next.row < size && next.col >= 0 && next.col < size;

            if (isInside && map[next.row][next.col] === 1) {
                frontier.push({ position: next, parent: position.shifted(rowStep, colStep) });
            }
        });
    }
}

function cellClickHandler(event) {
    if (isAnimating) return;

    const cell = event.currentTarget;
    const position = new Position(parseInt(cell.dataset.row), parseInt(cell.dataset.col));

    if (markers.mode) markers.place(position);
    else toggleWall(event, position);
}

function toggleWall(event, position) {
    const { row, col } = position;
    if (markers.has(position)) return;

    stopAnimation();
    map[row][col] = map[row][col] === 0 ? 1 : 0;
    event.currentTarget.classList.toggle('wall');

    if (map[row][col] === 1) {
        removePathFromCell(event.currentTarget);
    }
}

function removePathFromCell(cell) {
    cell.classList.remove('path');
    const arrow = cell.querySelector('.path-arrow');
    if (arrow) arrow.remove();
}

function stopAnimation() {
    clearInterval(animationInterval);
    isAnimating = false;
    document.querySelectorAll('.cell').forEach(cell => {
        cell.classList.remove('visited', 'frontier', 'path', 'current');
        cell.querySelectorAll('.path-arrow').forEach(arrow => arrow.remove());
    });
    markers.render();
}

function findPath() {
    const { start, end } = markers.positions;

    if (!start || !end) {
        resultParagraph.textContent = "Установите старт и финиш.";
        return;
    }

    stopAnimation();
    isAnimating = true;

    const openSet = [];
    const closedSet = [];

    openSet.push({
        position: start,
        gScore: 0,
        fScore: start.distanceTo(end),
        cameFrom: null
    });

    function animationStep() {
        if (openSet.length === 0) {
            stopAnimation();
            resultParagraph.textContent = "Путь не найден.";
            return;
        }

        const current = openSet.reduce((min, node) => node.fScore < min.fScore ? node : min, openSet[0]);
        const currentIndex = openSet.indexOf(current);
        const currentCell = getCell(current.position);
        currentCell.classList.add('current');

        if (current.position.equals(end)) {
            stopAnimation();
            const path = reconstructPath(current);
            animatePath(path);
            resultParagraph.textContent = `Путь найден! Длина: ${path.length - 1}`;
            return;
        }

        openSet.splice(currentIndex, 1);
        closedSet.push(current);

        getNeighbors(current.position).forEach(neighbor => {
            if (map[neighbor.row][neighbor.col] === 1 || closedSet.some(n => n.position.equals(neighbor))) {
                return;
            }

            const tentativeGScore = current.gScore + 1;
            let neighborNode = openSet.find(n => n.position.equals(neighbor));

            if (!neighborNode || tentativeGScore < neighborNode.gScore) {
                neighborNode = {
                    position: neighbor,
                    gScore: tentativeGScore,
                    fScore: tentativeGScore + neighbor.distanceTo(end),
                    cameFrom: current
                };

                if (!openSet.some(n => n.position.equals(neighbor))) {
                    openSet.push(neighborNode);
                    if (!markers.has(neighbor)) {
                        getCell(neighbor).classList.add('frontier');
                    }
                }
            }
        });

        setTimeout(() => {
            if (!markers.has(current.position)) {
                currentCell.classList.remove('current', 'frontier');
                currentCell.classList.add('visited');
            }
        }, animationSpeed / 2);
    }

    animationInterval = setInterval(animationStep, animationSpeed);
}

function getNeighbors(position) {
    const neighbors = [];
    if (position.row > 0) neighbors.push(position.shifted(-1, 0));
    if (position.row < mapSize - 1) neighbors.push(position.shifted(1, 0));
    if (position.col > 0) neighbors.push(position.shifted(0, -1));
    if (position.col < mapSize - 1) neighbors.push(position.shifted(0, 1));
    return neighbors;
}

function reconstructPath(current) {
    const path = [];
    while (current) {
        path.unshift(current);
        current = current.cameFrom;
    }
    return path;
}

async function animatePath(path) {
    document.querySelectorAll('.path, .path-arrow').forEach(el => el.remove());

    for (let i = 0; i < path.length; i++) {
        const point = path[i].position;
        const cell = getCell(point);
        if (!cell || markers.has(point)) continue;

        cell.classList.add('path');

        if (i < path.length - 1) {
            const next = path[i + 1].position;
            const arrow = document.createElement('div');
            arrow.className = 'path-arrow';

            let svgPath = '';
            if (next.row < point.row) svgPath = 'M12 4l-8 8h5v8h6v-8h5z';
            else if (next.row > point.row) svgPath = 'M12 20l-8-8h5v-8h6v8h5z';
            else if (next.col < point.col) svgPath = 'M4 12l8-8v5h8v6h-8v5z';
            else svgPath = 'M20 12l-8 8v-5h-8v-6h8v-5z';

            arrow.innerHTML = `
                <svg viewBox="0 0 24 24" class="arrow-svg">
                    <path d="${svgPath}"/>
                </svg>
            `;

            cell.appendChild(arrow);
        }

        cell.style.transform = 'scale(1.1)';
        setTimeout(() => {
            cell.style.transform = 'scale(1)';
        }, 200);

        await new Promise(resolve => setTimeout(resolve, animationSpeed / 2));
    }
}

function clearMap() {
    stopAnimation();
    map = [];
    mapContainer.innerHTML = '';
    markers.reset();
    generateMap(mapSize);
}

generateMapButton.addEventListener('click', () => {
    generateMap(parseInt(mapSizeInput.value));
    markers.reset();
});

generateMazeButton.addEventListener('click', () => {
    generateMaze(parseInt(mapSizeInput.value));
    markers.reset();
});

setStartButton.addEventListener('click', () => markers.choose('start'));
setEndButton.addEventListener('click', () => markers.choose('end'));
findPathButton.addEventListener('click', findPath);
clearMapButton.addEventListener('click', clearMap);

speedControl.addEventListener('input', () => {
    animationSpeed = 100 - speedControl.value;
});

generateMap(mapSize);