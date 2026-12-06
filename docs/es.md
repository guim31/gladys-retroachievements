# RetroAchievements

## Presentación

Esta integración sigue las cuentas de **RetroAchievements** que usted elija (la suya, las de sus amigos, las de sus hijos): puntos hardcore y softcore, RetroPoints, rango en el sitio, el juego en curso y su actividad en el juego («Level 3, 2 lives»), el último logro, los logros desbloqueados en las últimas 24 horas y los juegos dominados, completados y superados. Cada usuario se convierte en un dispositivo de Gladys, un widget del panel muestra los últimos logros con sus insignias, y los desencadenantes de escena permiten a Gladys reaccionar a un nuevo logro o a un juego dominado.

Lee la **API web oficial de RetroAchievements** con su clave de API web gratuita, en solo lectura: nunca se modifica nada en su cuenta. Sin relación con RetroAchievements.org.

Desarrollada sin una cuenta de RetroAchievements a mano, contra un servidor falso fiel a la documentación de la API: sus comentarios son bienvenidos.

## Requisitos previos

- Gladys Assistant 5.1.0 o posterior.
- Una **cuenta de RetroAchievements** gratuita y su **clave de API web**: inicie sesión en [retroachievements.org](https://retroachievements.org), abra sus ajustes y copie la clave de la sección «Keys».
- Los nombres de usuario a seguir: cualquier perfil de RetroAchievements se puede seguir con su clave.

## Configuración

En Gladys, **Integraciones**, **RetroAchievements**, **Configuración**:

| Campo                              | Contenido                                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Su nombre de usuario               | La cuenta de la clave. También se sigue.                                                                                        |
| Clave de API web                   | La clave de la sección «Keys» de sus ajustes. Guardada en la configuración de Gladys, nunca escrita en los registros.           |
| Otros usuarios a seguir            | Amigos o familia, separados por comas, 9 como máximo además de su cuenta. Vacío: solo su cuenta.                                |
| Intervalo de actualización         | 5, 10, 15 o 30 minutos (5 por defecto).                                                                                         |
| Idioma de los nombres de funciones | Inglés, francés (por defecto), alemán o español: los nombres de las funciones al crearlas, y los textos enviados a las escenas. |

Abra después la pestaña **Descubrimiento** y añada los usuarios que desee como dispositivos. El botón **Comprobar los usuarios**, debajo de la configuración, verifica la clave y busca cada usuario introducido.

## Dispositivos

Un dispositivo por usuario, llamado «RetroAchievements» seguido del nombre de usuario. Un usuario se reconoce por el identificador permanente que RetroAchievements da a la cuenta (ULID): cambiar el nombre de la cuenta conserva el dispositivo. Todas las funciones son de solo lectura.

| Función                       | Tipo     | Contenido                                                                          |
| ----------------------------- | -------- | ---------------------------------------------------------------------------------- |
| Puntos hardcore               | Contador | Puntos obtenidos en modo hardcore.                                                 |
| Puntos softcore               | Contador | Puntos obtenidos en modo softcore.                                                 |
| RetroPoints                   | Contador | Los puntos ponderados del sitio («white points»).                                  |
| Rango en el sitio             | Contador | Rango entre todos los usuarios; no se publica para un usuario sin rango.           |
| Jugando                       | Binario  | 1 mientras la actividad en el juego se haya actualizado en los últimos 10 minutos. |
| Juego actual                  | Texto    | El juego y su consola, «Ninguno» si no.                                            |
| Actividad en el juego         | Texto    | Lo que el juego dice del jugador («Level 3, 2 lives»), «No está jugando» si no.    |
| Último logro                  | Texto    | El último logro y su juego.                                                        |
| Logros (24 h)                 | Contador | Logros desbloqueados en las últimas 24 horas.                                      |
| Juegos dominados              | Contador | Juegos dominados (todos los logros en hardcore).                                   |
| Juegos completados (softcore) | Contador | Juegos completados (todos los logros en softcore).                                 |
| Juegos superados              | Contador | Juegos superados, en hardcore y en softcore.                                       |

Los contadores y «Jugando» se pueden usar en las condiciones de escena de Gladys («Logros (24 h)» mayor que 10, «Jugando» igual a 1).

## Widget

**RetroAchievements**: para un usuario (ajuste; vacío: su cuenta), cuatro mosaicos (puntos hardcore, logros de las últimas 24 horas, juegos dominados, rango), a qué está jugando ahora con la actividad en el juego, y una cuadrícula de los logros desbloqueados en las últimas 24 horas con sus **insignias** y puntos (oro para hardcore). Al pulsar una insignia se muestran la descripción, el juego, la fecha y un enlace a la página del logro. Dos ajustes ocultan los mosaicos y el juego actual. El widget muestra la última actualización; solo las imágenes de las insignias se obtienen bajo demanda y luego se guardan en caché.

## Desencadenantes de escena

Cada desencadenante se puede limitar a un usuario (vacío: cualquier usuario) y pasa el nombre de usuario a las acciones de la escena. La primera actualización tras un arranque de la integración solo registra la situación: no desencadena nada. Un evento se detecta en la siguiente actualización (5 minutos por defecto).

| Desencadenante            | Cuándo                                                                                                                        | Información transmitida                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Logro desbloqueado        | Un usuario seguido desbloquea un logro. Filtro opcional: hardcore o softcore. Como máximo 10 por usuario y por actualización. | Nombre de usuario, logro, descripción, puntos, juego, consola, modo, dirección de la imagen de la insignia |
| Juego dominado o superado | Un usuario seguido domina, completa o supera un juego. Filtro opcional: el tipo de distinción.                                | Nombre de usuario, distinción, juego, consola                                                              |

## Acción de escena

**Leer un usuario de RetroAchievements** pasa a los pasos siguientes de la escena el nombre de usuario, jugando (sí/no), el juego actual, la actividad en el juego, los puntos hardcore y softcore, el rango (0 sin rango), los logros de las últimas 24 horas, el último logro y los juegos dominados. Lee la última actualización, sin consultar RetroAchievements.

## Acción de configuración

**Comprobar los usuarios** verifica la clave de API web y responde, para cada usuario introducido, sus puntos hardcore o el motivo por el que no se encontró.

## Ejemplos de escenas

- **Fanfarria de logros**: desencadenante «Logro desbloqueado» en su cuenta, luego hacer parpadear las luces del salón en dorado y anunciar «[logro] desbloqueado en [juego]» en el altavoz.
- **Fiesta de dominio**: desencadenante «Juego dominado o superado» con la distinción «Dominado (hardcore)», luego enviarse el mensaje «¡[juego] dominado!» y reproducir una melodía de victoria.
- **Hora de dormir**: cada día de colegio a las 21:00, «Leer un usuario de RetroAchievements» en la cuenta de su hijo, «Continuar solo si» jugando es verdadero, luego enviar un recordatorio al altavoz familiar.

## Actualización y cuotas de RetroAchievements

La integración se actualiza sola en el intervalo elegido (no depende del sondeo de Gladys). Para cada usuario y en cada actualización hace dos solicitudes (resumen, logros de las últimas 24 horas); las distinciones se leen al arrancar, tras nuevos logros y cada 6 horas. Con el intervalo por defecto y dos usuarios, son unas 1.200 solicitudes al día. RetroAchievements aplica un límite de frecuencia sin publicar sus cifras y pide a los usuarios de la API que sean razonables: si responde «demasiadas solicitudes» (HTTP 429), la integración hace una pausa de 15 minutos y lo indica en la pantalla de configuración. Elija un intervalo más largo si sigue a muchos usuarios.

## Resolución de problemas

- **«RetroAchievements ha rechazado la clave de API web»** en la pantalla de configuración: copie de nuevo la clave de la sección «Keys» de sus ajustes (32 caracteres, sin espacios). Restablecerla allí invalida la anterior.
- **Falta un usuario en la pestaña Descubrimiento**: compruebe la ortografía con «Comprobar los usuarios»; es el nombre de la dirección del perfil (retroachievements.org/user/Nombre).
- **«Jugando» se queda en 0 durante una partida**: el emulador debe tener RetroAchievements activado y el juego debe tener actividad en el juego (rich presence); una sesión sin conexión solo se ve una vez sincronizada.
- **RetroAchievements no responde**: la integración conserva los últimos estados conocidos y lo vuelve a intentar en cada intervalo; la pantalla de configuración lo indica.
- **Más detalles**: defina la variable de entorno `LOG_LEVEL=debug` en el contenedor. Los registros normales solo contienen arranques, errores y recuperaciones.

## Límites

- Solo lectura: nada cambia en RetroAchievements.
- «Jugando» se deduce de la actividad en el juego (actualizada aproximadamente cada 2 minutos por los emuladores): un juego sin actividad en el juego, o una sesión sin conexión, puede no aparecer como jugando.
- Los logros se detectan en la siguiente actualización, nunca al instante; más de 10 a la vez para un usuario solo desencadenan los 10 más recientes.
- Una distinción que el usuario ocultó en su perfil se cuenta pero no desencadena nada.
- 10 usuarios como máximo (su cuenta y 9 más).
- Desarrollada sin una cuenta de RetroAchievements a mano: sus comentarios son bienvenidos en el foro de Gladys.
