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

let esperandoPC =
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



btnRecepcionar.innerText =
    "Enviar a PC";

btnRecepcionar.addEventListener(
    "click",
    enviarCapturaAPC
);



inputTracking.addEventListener(
    "keydown",
    (event) => {

        if (event.key === "Enter") {
            inputCliente.focus();
        }
    }
);



async function enviarCapturaAPC() {

    if (esperandoPC) {
        return;
    }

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

    esperandoPC =
        true;

    bloqueoEscaneo =
        true;

    btnRecepcionar.disabled =
        true;

    btnRecepcionar.innerText =
        "Enviando a PC...";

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
                "No se pudo enviar la captura a la PC.",
                "error"
            );

            liberarEscaneo();

            return;
        }

        mostrarResultado(
            `
                <h2>Enviado a PC</h2>

                <p>
                    <b>Tracking:</b>
                    ${tracking}
                </p>

                <p>
                    <b>Destinatario:</b>
                    ${cliente || "-"}
                </p>

                <p>
                    Esperando recepción en la web de Correo...
                </p>
            `,
            "ok"
        );

        btnRecepcionar.innerText =
            "Esperando PC...";

        esperarProcesamientoPC();

    } catch (error) {

        mostrarResultado(
            "Error de conexión enviando a PC.",
            "error"
        );

        liberarEscaneo();
    }
}



async function esperarProcesamientoPC() {

    try {

        const response =
            await fetch(
                API_URL +
                "?accion=OBTENER_SESION_MOVIL&token=" +
                encodeURIComponent(token)
            );

        const data =
            await response.json();

        /*
            Recepción completada correctamente.
        */

        if (
            data.ok &&
            (
                data.estadoCaptura === "PROCESADA" ||
                data.estadoCaptura === "LISTA"
            )
        ) {

            mostrarResultado(
                `
                    <h2>Recepcionada en PC</h2>

                    <p>
                        La pieza fue procesada correctamente.
                    </p>

                    <p>
                        Ya podés escanear una nueva pieza.
                    </p>
                `,
                "ok"
            );

            limpiarFormulario();

            liberarEscaneo();

            return;
        }

        /*
            La PC informó un error momentáneo.
            Seguimos esperando por si luego
            termina correctamente.
        */

        if (
            data.ok &&
            data.estadoCaptura === "ERROR"
        ) {

            mostrarResultado(
                `
                    <h2>Revisando PC...</h2>

                    <p>
                        La PC informó un problema temporal.
                    </p>

                    <p>
                        Esperando confirmación final...
                    </p>
                `,
                "error"
            );

            setTimeout(
                esperarProcesamientoPC,
                3000
            );

            return;
        }

        /*
            Estados intermedios:
            PENDIENTE_PC
            PROCESANDO
        */

        setTimeout(
            esperarProcesamientoPC,
            1500
        );

    } catch (error) {

        console.error(
            "Error esperando confirmación:",
            error
        );

        mostrarResultado(
            "Error esperando confirmación de PC.",
            "error"
        );

        liberarEscaneo();
    }
}



function liberarEscaneo() {

    esperandoPC =
        false;

    bloqueoEscaneo =
        false;

    btnRecepcionar.disabled =
        false;

    btnRecepcionar.innerText =
        "Enviar a PC";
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

        if (
            bloqueoEscaneo ||
            esperandoPC
        ) {
            return;
        }

        bloqueoEscaneo =
            true;

        try {

            beep.currentTime =
                0;

            beep.play();

        } catch (e) {}

        inputTracking.value =
            normalizarTracking(
                decodedText
            );

        inputCliente.focus();

        setTimeout(
            () => {

                if (!esperandoPC) {
                    bloqueoEscaneo =
                        false;
                }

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