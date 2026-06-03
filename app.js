const API_URL =
    "https://sparkling-meadow-f10cconsulta-paquetes-api.juanantoniomarzialetti.workers.dev";

const params =
    new URLSearchParams(window.location.search);

const token =
    params.get("token");

const inputTracking =
    document.getElementById("tracking");

const inputCliente =
    document.getElementById("cliente");

const inputDni =
    document.getElementById("dni");

const btnRecepcionar =
    document.getElementById("btnRecepcionar");

const resultado =
    document.getElementById("resultado");

const estadoSesion =
    document.getElementById("estadoSesion");

const beep =
    document.getElementById("beep");

let bloqueoEscaneo =
    false;

if (!token) {

    estadoSesion.innerHTML =
        "Sesión inválida. Volvé a escanear el QR desde la extensión.";

    btnRecepcionar.disabled =
        true;

} else {

    estadoSesion.innerHTML =
        "Sesión móvil vinculada.";
}

btnRecepcionar.addEventListener(
    "click",
    recepcionarPieza
);

inputTracking.addEventListener(
    "keydown",
    (event) => {

        if (event.key === "Enter") {
            inputCliente.focus();
        }
    }
);

async function recepcionarPieza() {

    const tracking =
        normalizarTracking(
            inputTracking.value
        );

    const cliente =
        inputCliente
        .value
        .trim()
        .toUpperCase();

    const dni =
        inputDni
        .value
        .trim();

    if (!tracking) {

        mostrarResultado(
            "Falta HC/TN.",
            "error"
        );

        return;
    }

    if (!cliente) {

        mostrarResultado(
            "Falta nombre completo del destinatario.",
            "error"
        );

        return;
    }

    btnRecepcionar.disabled =
        true;

    btnRecepcionar.innerText =
        "Recepcionando...";

    try {

        const response =
            await fetch(
                API_URL,
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        accion:
                            "ENVIAR_CAPTURA_MOVIL",

                        token,
                        tracking,
                        cliente,
                        dni,
                        operador:
                            "MOVIL"
                    })
                }
            );

        const data =
            await response.json();

        if (!data.ok) {

            mostrarResultado(
                data.mensaje ||
                "No se pudo recepcionar.",
                "error"
            );

            return;
        }

        /*
            PIEZA YA EXISTENTE EN STOCK
        */

        if (data.yaExistia) {

            mostrarResultado(
                `
                    <h2>Pieza ya registrada</h2>

                    <p>
                        <b>Tracking:</b>
                        ${data.tracking || "-"}
                    </p>

                    <p>
                        <b>Estado:</b>
                        ${data.estado || "-"}
                    </p>

                    <p>
                        <b>Destinatario:</b>
                        ${data.cliente || "-"}
                    </p>

                    <p>
                        <b>DNI:</b>
                        ${data.dni || "-"}
                    </p>

                    <p>
                        <b>Ubicación:</b>
                        ${data.ubicacion || "-"}
                    </p>

                    <p>
                        <b>Vencimiento:</b>
                        ${formatearFecha(data.fechaVencimiento)}
                    </p>

                    <p style="font-weight:bold;">
                        No se volvió a recepcionar.
                    </p>
                `,
                "error"
            );

            limpiarFormulario();

            return;
        }

        /*
            RECEPCION CORRECTA
        */

        mostrarResultado(
            `
                <h2>Recepción correcta</h2>

                <p>
                    <b>Tracking:</b>
                    ${data.tracking || tracking}
                </p>

                <p>
                    <b>Destinatario:</b>
                    ${cliente || "-"}
                </p>

                <p>
                    <b>Ubicación:</b>
                    ${data.ubicacion || "-"}
                </p>

                <p>
                    <b>Próxima:</b>
                    ${data.proximaUbicacion || "-"}
                </p>
            `,
            "ok"
        );

        limpiarFormulario();

    } catch (error) {

        mostrarResultado(
            "Error de conexión.",
            "error"
        );

    } finally {

        btnRecepcionar.disabled =
            false;

        btnRecepcionar.innerText =
            "Recepcionar pieza";
    }
}

function normalizarTracking(valor) {

    let tracking =
        String(valor || "")
        .trim()
        .toUpperCase()
        .replace(/\s/g, "");

    if (
        /^[A-Z]{2}/.test(tracking) &&
        !tracking.endsWith("AR")
    ) {
        tracking += "AR";
    }

    return tracking;
}

function limpiarFormulario() {

    inputTracking.value =
        "";

    inputCliente.value =
        "";

    inputDni.value =
        "";

    inputTracking.focus();
}

function mostrarResultado(texto, tipo) {

    resultado.className =
        `resultado ${tipo}`;

    resultado.innerHTML =
        texto;
}

const scanner =
    new Html5QrcodeScanner(
        "reader",
        {
            fps: 10,
            qrbox: {
                width: 250,
                height: 250
            },
            rememberLastUsedCamera: true
        },
        false
    );

scanner.render(
    (decodedText) => {

        if (bloqueoEscaneo) {
            return;
        }

        bloqueoEscaneo =
            true;

        try {
            beep.currentTime = 0;
            beep.play();
        } catch (e) {}

        inputTracking.value =
            normalizarTracking(decodedText);

        inputCliente.focus();

        setTimeout(
            () => {
                bloqueoEscaneo = false;
            },
            1500
        );
    },
    () => {}
);

function formatearFecha(fecha) {

    if (!fecha) {
        return "-";
    }

    const date =
        new Date(fecha);

    if (isNaN(date.getTime())) {
        return fecha;
    }

    return date.toLocaleDateString("es-AR");
}