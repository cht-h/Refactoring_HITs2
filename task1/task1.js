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

const getCell = (row, col) =>
    document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);

class Markers {
    positions = { start: null, end: null };
    mode = null;

    choose(type) {
        if (isAnimating) return;
        this.mode = type;
        this.updateButtons();
    }

    place(row, col) {
        const type = this.mode;
        const other = this.positions[type === 'start' ? 'end' : 'start'];
        if (map[row][col] === 1) return;
        if (other && Math.abs(row - other.row) + Math.abs(col - other.col) <= 1) return;

        const old = this.positions[type];
        if (old) getCell(old.row, old.col).classList.remove(type);

        this.positions[type] = { row, col };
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
            if (position) getCell(position.row, position.col).classList.add(type);
        }
    }

    has(row, col) {
        return Object.values(this.positions).some(p => p && p.row === row && p.col === col);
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
            mapContainer.appendChild(createCell(row, col));
        }
    }
}

function createCell(row, col) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.row = row;
    cell.dataset.col = col;

    cell.addEventListener('click', function (event) {
        if (event.target === cell) {
            cellClickHandler(event);
        }
    });

    cell.addEventListener('click', function (event) {
        if (event.target.closest('.path-arrow')) {
            event.stopPropagation();
            stopAnimation();
            map[row][col] = 1;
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
            getCell(row, col).classList.add('wall');
        }
    }

    const startRow = Math.floor(Math.random() * Math.floor(size / 2)) * 2 + 1;
    const startCol = Math.floor(Math.random() * Math.floor(size / 2)) * 2 + 1;

    const frontier = [[startRow, startCol, startRow, startCol]];
    map[startRow][startCol] = 0;
    getCell(startRow, startCol).classList.remove('wall');

    while (frontier.length > 0) {
        const [row, col, parentRow, parentCol] = frontier.splice(Math.floor(Math.random() * frontier.length), 1)[0];

        if (map[row][col] === 1) {
            map[row][col] = 0;
            map[parentRow][parentCol] = 0;

            getCell(row, col).classList.remove('wall');
            getCell(parentRow, parentCol).classList.remove('wall');

            await new Promise(resolve => setTimeout(resolve, 10));
        }

        if (row >= 2 && map[row - 2][col] === 1) frontier.push([row - 2, col, row - 1, col]);
        if (col >= 2 && map[row][col - 2] === 1) frontier.push([row, col - 2, row, col - 1]);
        if (row < size - 2 && map[row + 2][col] === 1) frontier.push([row + 2, col, row + 1, col]);
        if (col < size - 2 && map[row][col + 2] === 1) frontier.push([row, col + 2, row, col + 1]);
    }
}

function cellClickHandler(event) {
    if (isAnimating) return;

    const cell = event.currentTarget;
    const row = parseInt(cell.dataset.row);
    const col = parseInt(cell.dataset.col);

    if (markers.mode) markers.place(row, col);
    else toggleWall(event, row, col);
}

function toggleWall(event, row, col) {
    if (markers.has(row, col)) return;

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

function heuristic(a, b) {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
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
        row: start.row,
        col: start.col,
        gScore: 0,
        fScore: heuristic(start, end),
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
        const currentCell = getCell(current.row, current.col);
        currentCell.classList.add('current');

        if (current.row === end.row && current.col === end.col) {
            stopAnimation();
            const path = reconstructPath(current);
            animatePath(path);
            resultParagraph.textContent = `Путь найден! Длина: ${path.length - 1}`;
            return;
        }

        openSet.splice(currentIndex, 1);
        closedSet.push(current);

        getNeighbors(current.row, current.col).forEach(neighbor => {
            if (map[neighbor.row][neighbor.col] === 1 || closedSet.some(n => n.row === neighbor.row && n.col === neighbor.col)) {
                return;
            }

            const tentativeGScore = current.gScore + 1;
            let neighborNode = openSet.find(n => n.row === neighbor.row && n.col === neighbor.col);

            if (!neighborNode || tentativeGScore < neighborNode.gScore) {
                neighborNode = {
                    row: neighbor.row,
                    col: neighbor.col,
                    gScore: tentativeGScore,
                    fScore: tentativeGScore + heuristic(neighbor, end),
                    cameFrom: current
                };

                if (!openSet.some(n => n.row === neighbor.row && n.col === neighbor.col)) {
                    openSet.push(neighborNode);
                    if (!markers.has(neighbor.row, neighbor.col)) {
                        getCell(neighbor.row, neighbor.col).classList.add('frontier');
                    }
                }
            }
        });

        setTimeout(() => {
            if (!markers.has(current.row, current.col)) {
                currentCell.classList.remove('current', 'frontier');
                currentCell.classList.add('visited');
            }
        }, animationSpeed / 2);
    }

    animationInterval = setInterval(animationStep, animationSpeed);
}

function getNeighbors(row, col) {
    const neighbors = [];
    if (row > 0) neighbors.push({ row: row - 1, col });
    if (row < mapSize - 1) neighbors.push({ row: row + 1, col });
    if (col > 0) neighbors.push({ row, col: col - 1 });
    if (col < mapSize - 1) neighbors.push({ row, col: col + 1 });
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
        const point = path[i];
        const cell = getCell(point.row, point.col);
        if (!cell || markers.has(point.row, point.col)) continue;

        cell.classList.add('path');

        if (i < path.length - 1) {
            const next = path[i + 1];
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