(() => {

/* =========================================================
CONFIGURACIÓN
========================================================= */

const SIZE = 10;

const SHIPS = [
{
    id: "carrier",
    name: "Portaaviones",
    size: 5
},
{
    id: "battleship",
    name: "Acorazado",
    size: 4
},
{
    id: "cruiser",
    name: "Crucero",
    size: 3
},
{
    id: "submarine",
    name: "Submarino",
    size: 3
},
{
    id: "destroyer",
    name: "Destructor",
    size: 2
}
];

/* =========================================================
DOM
========================================================= */

const nameInput = document.getElementById("name");
const roomCodeInput = document.getElementById("roomCode");
const lobby = document.getElementById("lobby");
const roomInfo = document.getElementById("roomInfo");
const roomIdEl = document.getElementById("roomId");
const playersEl = document.getElementById("players");
const scoreBox = document.getElementById("scoreBox");
const myShipsEl = document.getElementById("myShips");
const enemyShipsEl = document.getElementById("enemyShips");
const statusEl = document.getElementById("status");
const game = document.getElementById("game");
const placementPanel = document.getElementById("placementPanel");
const boards = document.getElementById("boards");

const myGrid = document.getElementById("myGrid");
const myGridGame = document.getElementById("myGridGame");
const enemyGrid = document.getElementById("enemyGrid");

const fleetList = document.getElementById("fleetList");

const btnCreate = document.getElementById("btnCreate");
const btnJoin = document.getElementById("btnJoin");
const btnCopy = document.getElementById("btnCopy");
const btnLeave = document.getElementById("btnLeave");
const btnRotate = document.getElementById("btnRotate");
const btnRandom = document.getElementById("btnRandom");
const btnReady = document.getElementById("btnReady");
const btnRematch = document.getElementById("btnRematch");

const startPlayerPanel = document.getElementById("startPlayerPanel");

/* =========================================================
ESTADO
========================================================= */

let peer = null;
let conn = null;

let isHost = false;

let myName = "Jugador";
let rivalName = "Rival";

let myBoard = createEmptyBoard();
let enemyBoard = createEmptyBoard();

let myShips = [];
let enemyShips = [];

let selectedShip = null;

let horizontal = true;

let ready = false;
let rivalReady = false;

let myTurn = false;
let gameOver = false;
let connected = false;

let startingPlayer = "host";
let startingPlayerReceived = false;

/* =========================================================
UTILIDADES
========================================================= */

function createEmptyBoard() {
    return Array.from(
        { length: SIZE },
        () => Array(SIZE).fill(null)
    );
}

function inside(row, col) {
    return (
        row >= 0 &&
        row < SIZE &&
        col >= 0 &&
        col < SIZE
    );
}

function shipCells(row, col, size, horizontal) {

    const cells = [];

    for (let i = 0; i < size; i++) {

        const r = horizontal ? row : row + i;
        const c = horizontal ? col + i : col;

        if (!inside(r, c)) {
            return null;
        }

        cells.push([r, c]);
    }

    return cells;
}

function canPlace(board, row, col, size, horizontal) {

    const cells = shipCells(
        row,
        col,
        size,
        horizontal
    );

    if (!cells) {
        return false;
    }

    for (const [r, c] of cells) {

        if (board[r][c] !== null) {
            return false;
        }
    }

    return true;
}

function placeShip(board, ship, row, col, horizontal) {

    const cells = shipCells(
        row,
        col,
        ship.size,
        horizontal
    );

    if (!cells) {
        return false;
    }

    if (!canPlace(
        board,
        row,
        col,
        ship.size,
        horizontal
    )) {
        return false;
    }

    cells.forEach(([r, c]) => {
        board[r][c] = ship.id;
    });

    return cells;
}

/* =========================================================
COLOCACIÓN ALEATORIA
========================================================= */

function randomPlacement() {

    myBoard = createEmptyBoard();
    myShips = [];

    for (const ship of SHIPS) {

        let placed = false;

        for (
            let attempts = 0;
            attempts < 1000;
            attempts++
        ) {

            const direction = Math.random() > 0.5;

            const row = Math.floor(
                Math.random() * SIZE
            );

            const col = Math.floor(
                Math.random() * SIZE
            );

            if (canPlace(
                myBoard,
                row,
                col,
                ship.size,
                direction
            )) {

                placeShip(
                    myBoard,
                    ship,
                    row,
                    col,
                    direction
                );

                myShips.push({
                    id: ship.id,
                    name: ship.name,
                    size: ship.size,
                    hits: 0,
                    sunk: false
                });

                placed = true;
                break;
            }
        }

        if (!placed) {
            return randomPlacement();
        }
    }

    selectedShip = null;

    renderPlacement();
}

/* =========================================================
FLOTA
========================================================= */

function renderFleet() {

    fleetList.innerHTML = "";

    SHIPS.forEach(ship => {

        const item = document.createElement("div");

        item.className = "fleet-item";

        const existing = myShips.find(
            s => s.id === ship.id
        );

        if (existing) {
            item.classList.add("done");
        }

        if (
            selectedShip &&
            selectedShip.id === ship.id
        ) {
            item.classList.add("selected");
        }

        item.innerHTML = `
            <span class="ship-name">
                ${ship.name}
            </span>

            <span class="ship-size">
                ${ship.size} casillas
                ${existing ? " ✓" : ""}
            </span>
        `;

        if (!existing && !ready) {

            item.addEventListener("click", () => {

                selectedShip = ship;

                statusEl.textContent =
                    `🚢 ${ship.name} seleccionado (${ship.size} casillas). ${
                        horizontal
                            ? "Orientación horizontal."
                            : "Orientación vertical."
                    }`;

                renderFleet();
                renderPlacement();
            });
        }

        fleetList.appendChild(item);
    });
}

/* =========================================================
RENDER TABLEROS
========================================================= */

function renderGrid(container, board, isEnemy) {

    container.innerHTML = "";

    for (let row = 0; row < SIZE; row++) {

        for (let col = 0; col < SIZE; col++) {

            const cell = document.createElement("button");

            cell.className = "cell";

            const value = board[row][col];

            if (value) {

                if (value === "miss") {
                    cell.classList.add("miss");
                }

                else if (value === "hit") {
                    cell.classList.add("hit");
                }

                else if (value === "sunk") {
                    cell.classList.add("sunk");
                }

                else if (!isEnemy) {
                    cell.classList.add("ship");
                }
            }

            if (
                isEnemy &&
                (
                    value === "hit" ||
                    value === "miss" ||
                    value === "sunk"
                )
            ) {
                cell.disabled = true;
            }

            if (isEnemy) {

                cell.addEventListener("click", () => {
                    fire(row, col);
                });
            }

            container.appendChild(cell);
        }
    }
}

function renderPlacement() {

    renderGrid(
        myGrid,
        myBoard,
        false
    );

    renderFleet();

    btnReady.disabled =
        myShips.length !== SHIPS.length;
}

function renderBoards() {

    renderGrid(
        myGridGame,
        myBoard,
        false
    );

    renderGrid(
        enemyGrid,
        enemyBoard,
        true
    );

    myShipsEl.textContent =
        countRemainingShips(myShips);

    enemyShipsEl.textContent =
        countRemainingShips(enemyShips);
}

/* =========================================================
COLOCACIÓN MANUAL
========================================================= */

myGrid.addEventListener("click", event => {

    if (!selectedShip || ready) {
        return;
    }

    const cells = Array.from(myGrid.children);

    const clickedCell = event.target.closest(".cell");

    const index = cells.indexOf(clickedCell);

    if (index < 0) {
        return;
    }

    const row = Math.floor(index / SIZE);
    const col = index % SIZE;

    if (!canPlace(
        myBoard,
        row,
        col,
        selectedShip.size,
        horizontal
    )) {

        statusEl.textContent =
            "❌ Ese barco no cabe ahí.";

        return;
    }

    placeShip(
        myBoard,
        selectedShip,
        row,
        col,
        horizontal
    );

    myShips.push({
        id: selectedShip.id,
        name: selectedShip.name,
        size: selectedShip.size,
        hits: 0,
        sunk: false
    });

    selectedShip = null;

    renderPlacement();

    if (myShips.length === SHIPS.length) {

        statusEl.textContent =
            "✅ Toda tu flota está colocada. Confirma tu posición.";
    }
});

btnRotate.addEventListener("click", () => {

    if (ready) {
        return;
    }

    horizontal = !horizontal;

    statusEl.textContent = horizontal
        ? "↔️ Orientación horizontal."
        : "↕️ Orientación vertical.";
});

btnRandom.addEventListener("click", () => {

    if (ready) {
        return;
    }

    randomPlacement();

    statusEl.textContent =
        "🎲 Flota colocada aleatoriamente.";
});

/* =========================================================
ELECCIÓN DEL JUGADOR INICIAL
========================================================= */

function getStartingPlayer() {

    const selected = document.querySelector(
        'input[name="startingPlayer"]:checked'
    );

    return selected ? selected.value : "host";
}

function updateStartingPlayerUI() {

    if (!startPlayerPanel) {
        return;
    }

    if (isHost) {

        startPlayerPanel.classList.remove("hidden");

    } else {

        startPlayerPanel.classList.add("hidden");
    }
}

function sendStartingPlayer() {

    if (!isHost) {
        return;
    }

    startingPlayer = getStartingPlayer();

    sendData({
        type: "startingPlayer",
        player: startingPlayer
    });
}

if (startPlayerPanel) {

    startPlayerPanel
        .querySelectorAll(
            'input[name="startingPlayer"]'
        )
        .forEach(input => {

            input.addEventListener("change", () => {
                startingPlayer = getStartingPlayer();
            });

        });
}

/* =========================================================
DISPAROS
========================================================= */

function fire(row, col) {

    if (!connected) {
        return;
    }

    if (gameOver) {
        return;
    }

    if (!ready) {

        statusEl.textContent =
            "Primero coloca tu flota.";

        return;
    }

    if (!rivalReady) {

        statusEl.textContent =
            "⏳ Esperando a que tu rival esté listo.";

        return;
    }

    if (!myTurn) {

        statusEl.textContent =
            "⏳ No es tu turno.";

        return;
    }

    if (enemyBoard[row][col]) {
        return;
    }

    sendData({
        type: "fire",
        row: row,
        col: col
    });

    myTurn = false;

    statusEl.textContent =
        "💥 Disparo realizado. Esperando resultado...";

    renderBoards();
}

/* =========================================================
RECIBIR DISPARO
========================================================= */

function receiveFire(row, col) {

    let result = "miss";

    const shipId = myBoard[row][col];

    if (shipId) {

        result = "hit";

        const ship = myShips.find(
            s => s.id === shipId
        );

        if (ship) {

            ship.hits++;

            if (ship.hits >= ship.size) {

                ship.sunk = true;

                result = "sunk";
            }
        }

        myBoard[row][col] = result;

    } else {

        myBoard[row][col] = "miss";
    }

    const allSunk = myShips.every(
        ship => ship.sunk
    );

    sendData({
        type: "fireResult",
        row: row,
        col: col,
        result: result,
        gameOver: allSunk
    });

    if (allSunk) {

        gameOver = true;

        statusEl.textContent =
            "💀 ¡Tu flota ha sido destruida!";

        btnRematch.disabled = false;

    } else {

        myTurn = true;

        statusEl.textContent = result === "miss"
            ? "🌊 Tu rival falló. ¡Es tu turno!"
            : "💥 Tu rival acertó. ¡Es tu turno!";
    }

    renderBoards();
}

/* =========================================================
RESULTADO DEL DISPARO
========================================================= */

function processFireResult(
    row,
    col,
    result,
    enemyGameOver
) {

    enemyBoard[row][col] = result;

    if (result === "hit") {

        statusEl.textContent = "💥 ¡Impacto!";

        myTurn = true;

    }

    else if (result === "sunk") {

        statusEl.textContent =
            "🔥 ¡Has hundido un barco!";

        myTurn = true;

    }

    else {

        statusEl.textContent =
            "🌊 Agua. Turno del rival.";

        myTurn = false;
    }

    if (enemyGameOver) {

        gameOver = true;

        statusEl.textContent =
            "🏆 ¡Has destruido toda la flota enemiga!";

        btnRematch.disabled = false;
    }

    renderBoards();
}

/* =========================================================
CONEXIÓN PEERJS
========================================================= */

function initPeer(id = null) {

    statusEl.textContent = "🔌 Conectando...";

    peer = new Peer(id, {

        debug: 2,

        config: {
            iceServers: [
                {
                    urls: "stun:stun.l.google.com:19302"
                },
                {
                    urls: "stun:stun1.l.google.com:19302"
                }
            ]
        }
    });

    peer.on("open", peerId => {

        roomIdEl.textContent = peerId;

        updateRoomUX(true);

        updateStartingPlayerUI();

        if (!isHost) {

            const code = roomCodeInput.value.trim();

            conn = peer.connect(code);

            setupConnection();

        } else {

            statusEl.textContent =
                "🟢 Sala creada. Comparte el código.";
        }
    });

    peer.on("connection", connection => {

        if (isHost && !conn) {

            conn = connection;

            setupConnection();
        }
    });

    peer.on("error", error => {

        console.error(error);

        statusEl.textContent =
            "❌ Error: " + error.type;

        if (error.type === "peer-not-found") {

            alert("No se encontró la sala.");
        }
    });
}

/* =========================================================
CONFIGURAR CONEXIÓN
========================================================= */

function setupConnection() {

    conn.on("open", () => {

        connected = true;

        statusEl.textContent =
            "🟢 Rival conectado. Coloca tus barcos.";

        updateRoomUX(true);

        updateStartingPlayerUI();

        sendData({
            type: "playerInfo",
            name: myName
        });

        if (isHost) {
            sendStartingPlayer();
        }

        renderPlacement();
    });

    conn.on("data", data => {
        handleData(data);
    });

    conn.on("close", () => {

        alert("El rival se ha desconectado.");

        location.reload();
    });
}

/* =========================================================
MENSAJES
========================================================= */

function handleData(data) {

    switch (data.type) {

        case "playerInfo":

            rivalName = data.name || "Rival";

            updatePlayers();

            break;

        case "startingPlayer":

            startingPlayer = data.player;

            startingPlayerReceived = true;

            statusEl.textContent =
                startingPlayer === "host"
                    ? `🎯 ${rivalName} ha elegido comenzar.`
                    : "🎯 Has sido elegido para comenzar.";

            if (ready && rivalReady) {
                startGame();
            }

            break;

        case "ready":

            rivalReady = true;

            if (ready) {

                if (isHost || startingPlayerReceived) {
                    startGame();
                }

            } else {

                statusEl.textContent =
                    "🟢 Tu rival está listo. Termina de colocar tu flota.";
            }

            break;

        case "fire":

            receiveFire(
                data.row,
                data.col
            );

            break;

        case "fireResult":

            processFireResult(
                data.row,
                data.col,
                data.result,
                data.gameOver
            );

            break;

        case "newGame":

            resetGame();

            break;
    }
}

function sendData(data) {

    if (conn && conn.open) {
        conn.send(data);
    }
}

/* =========================================================
COMIENZO DEL JUEGO
========================================================= */

btnReady.addEventListener("click", () => {

    if (myShips.length !== SHIPS.length) {
        return;
    }

    if (isHost) {

        startingPlayer = getStartingPlayer();

        sendStartingPlayer();
    }

    ready = true;

    btnReady.disabled = true;

    sendData({
        type: "ready"
    });

    statusEl.textContent =
        "⏳ Esperando a que tu rival esté listo...";

    if (
        rivalReady &&
        (
            isHost ||
            startingPlayerReceived
        )
    ) {

        startGame();
    }
});

function startGame() {

    if (game.classList.contains("game-started")) {
        return;
    }

    if (!isHost && !startingPlayerReceived) {

        statusEl.textContent =
            "⏳ Recibiendo quién comienza...";

        return;
    }

    game.classList.add("game-started");

    placementPanel.classList.add("hidden");

    boards.classList.remove("hidden");

    if (startingPlayer === "host") {

        myTurn = isHost;

    } else {

        myTurn = !isHost;
    }

    gameOver = false;

    btnRematch.disabled = true;

    if (myTurn) {

        statusEl.textContent =
            "🎯 ¡Es tu turno! Dispara al tablero enemigo.";

    } else {

        statusEl.textContent =
            `⏳ Turno de ${rivalName}...`;
    }

    renderBoards();
}

/* =========================================================
NUEVA PARTIDA
========================================================= */

btnRematch.addEventListener("click", () => {

    if (!isHost) {

        statusEl.textContent =
            "⏳ El anfitrión debe iniciar la nueva partida.";

        return;
    }

    resetGame();

    sendData({
        type: "newGame"
    });
});

function resetGame() {

    myBoard = createEmptyBoard();

    enemyBoard = createEmptyBoard();

    myShips = [];

    enemyShips = [];

    selectedShip = SHIPS[0];

    ready = false;

    rivalReady = false;

    gameOver = false;

    myTurn = false;

    startingPlayerReceived = isHost;

    game.classList.remove("game-started");

    placementPanel.classList.remove("hidden");

    boards.classList.add("hidden");

    btnRematch.disabled = true;

    btnReady.disabled = true;

    updateStartingPlayerUI();

    if (isHost) {

        startingPlayer = getStartingPlayer();

    } else {

        startingPlayer = null;
    }

    renderPlacement();

    statusEl.textContent = isHost
        ? "🚢 Nueva partida. Coloca tus barcos y elige quién comienza."
        : "🚢 Nueva partida. Coloca tus barcos y espera la elección del anfitrión.";
}

/* =========================================================
CONTAR BARCOS
========================================================= */

function countRemainingShips(ships) {

    if (!ships.length) {
        return 0;
    }

    return ships.filter(
        ship => !ship.sunk
    ).length;
}

/* =========================================================
UI
========================================================= */

function updateRoomUX(inRoom) {

    lobby.classList.toggle("hidden", inRoom);

    roomInfo.classList.toggle("hidden", !inRoom);

    scoreBox.classList.toggle("hidden", !inRoom);

    game.classList.toggle("hidden", !inRoom);
}

function updatePlayers() {

    playersEl.innerHTML = `

        <div class="pill">

            <span>
                ${escapeHTML(myName)}

                <small>
                    (Tú)
                </small>
            </span>

            <b class="mark">
                ⚓
            </b>

        </div>

        <div class="pill">

            <span>
                ${escapeHTML(rivalName)}
            </span>

            <b class="mark">
                🎯
            </b>

        </div>

    `;
}

function escapeHTML(text) {

    return String(text)

        .replaceAll("&", "&amp;")

        .replaceAll("<", "&lt;")

        .replaceAll(">", "&gt;")

        .replaceAll('"', "&quot;")

        .replaceAll("'", "&#039;");
}

/* =========================================================
BOTONES DEL LOBBY
========================================================= */

btnCreate.addEventListener("click", () => {

    isHost = true;

    myName =
        nameInput.value.trim() ||
        "Anfitrión";

    startingPlayer = "host";

    initPeer();
});

btnJoin.addEventListener("click", () => {

    const code = roomCodeInput.value.trim();

    if (!code) {

        alert("Introduce el código de la sala.");

        return;
    }

    isHost = false;

    myName =
        nameInput.value.trim() ||
        "Invitado";

    startingPlayer = null;

    startingPlayerReceived = false;

    initPeer();
});

btnCopy.addEventListener("click", async () => {

    const id = roomIdEl.textContent;

    if (!id || id === "—") {
        return;
    }

    try {

        await navigator.clipboard.writeText(id);

        btnCopy.textContent = "¡Copiado!";

        setTimeout(() => {

            btnCopy.textContent = "Copiar";

        }, 1500);

    } catch {

        alert("Código de sala: " + id);
    }
});

btnLeave.addEventListener("click", () => {

    if (confirm("¿Quieres salir de la sala?")) {

        location.reload();
    }
});

/* =========================================================
INICIO
========================================================= */

// El tablero comienza vacío.
// El primer barco queda seleccionado para colocación manual.

selectedShip = SHIPS[0];

renderPlacement();

updateStartingPlayerUI();

})();