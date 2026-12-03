# PsicoCalc · Consulta

Prototipo separado de la [demo técnica PsicoCalc](https://github.com/nexodipa/psicocalc): registra puntuaciones PHQ-9 y GAD-7 por código, visualiza su evolución y prepara un informe A4. El almacenamiento local está cifrado en el navegador. No incorpora el catálogo de pruebas comerciales de la demo anterior; para el alcance de esa demo, consulta su [auditoría técnica](https://github.com/nexodipa/psicocalc/blob/main/AUDITORIA.md).

> **Estado: prototipo en revisión.** Pruébalo únicamente con datos ficticios. No se presenta como software clínico validado, instrumento diagnóstico ni protocolo de intervención. El cifrado local no implica cumplimiento legal ni sustituye una revisión profesional y de protección de datos.

[Qué hace](#qué-hace) · [Protección y límites](#seguridad) · [Arranque local](#desarrollo)

## Qué hace
- Pacientes por código, con evaluaciones PHQ-9 y GAD-7 por fecha (captura por dígitos o ítem a ítem; sin ítems en blanco ni imputación).
- Banda de severidad, punto de corte (≥ 10), algoritmo de síndrome depresivo mayor del PHQ-9 y alerta del ítem 9 con lenguaje de cribado.
- Evolución en el tiempo con diferencia entre evaluaciones. Solo el PHQ-9 lleva etiqueta de cambio (5 o más puntos, Löwe et al., 2004); en el GAD-7 se muestra la diferencia sin interpretarla.
- Informe A4 imprimible o PDF, con el perfil profesional y registro en blanco hasta que exista.

## Seguridad
- PBKDF2-SHA-256 (600 000 iteraciones) + AES-256-GCM, IV nuevo en cada guardado, parámetros del sobre autenticados.
- Texto en claro solo en memoria con la sesión desbloqueada; en `localStorage` y en las copias `.psicovault` solo hay el sobre cifrado.
- Bloqueo automático a los 10 minutos de inactividad. Sin servidor, sin telemetría.
- **No hay recuperación de contraseña.** Si el navegador borra sus datos, solo queda la copia exportada.
- No protege contra software malicioso en el equipo ni contra una contraseña débil.

## Decisiones propias y límites
- Solo instrumentos de uso libre (Pfizer: «no se requiere permiso para reproducir, traducir, mostrar o distribuir»). Sin SDQ (exige textos oficiales) ni pruebas comerciales.
- Los textos en español son los de la versión Pfizer «Spanish for the USA». Existen otras adaptaciones con redacción distinta; no mezclar versiones en un mismo paciente.
- El PHQ-9 de la demo antigua tenía ítems que no coincidían con la versión oficial; aquí se reemplazaron.
- Pendiente antes de uso con pacientes reales: título registrado, revisión legal del tratamiento de datos de salud (LOPDP), y revisión de los textos si el centro usa otra versión validada.

## Desarrollo
```sh
npm install
npm run dev
```

Abre la dirección que imprime Vite y prueba el flujo con un código inventado, como `DEMO-01`. Para revisar el proyecto, `npm test` ejecuta las pruebas y `npm run build` genera la compilación. Las pruebas de software no acreditan validez clínica.
