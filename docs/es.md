# Zidoo

Siga y controle sus reproductores multimedia **Zidoo** (Z9X, Z10, Z1000, UHD3000, UHD5000, UHD8000…) desde Gladys,
en su red local, mediante la API de control de Zidoo: lo que se reproduce, encendido con Wake-on-LAN, teclas del
mando a distancia, escenas cuando empieza o termina una película o una música.

> Desarrollada sin el hardware, según la documentación de la API de Zidoo: sus comentarios son bienvenidos en el
> foro de Gladys.

## Lo que obtiene

Un dispositivo por reproductor, con:

- **Encendido**: encendido / apagado. Apagar pone el reproductor en espera (o lo apaga por completo, vea la
  configuración); encender lo despierta por Wake-on-LAN, a través de Gladys, y con la tecla de encendido si aún
  responde.
- **Actividad**: reproduciendo un vídeo, reproduciendo música, sin reproducción, o apagado (no responde).
- **Reproductor de música de Gladys 5.3**: reproducción (reproducir, pausa, detener), título, artista, álbum,
  duración y posición (salto), para el reproductor de vídeo y el de música del Zidoo. La caja «Música» del panel lo
  muestra como cualquier reproductor.
- **Teclas del mando** como botones: reproducir, pausa, detener, anterior, siguiente, retroceso rápido, avance
  rápido, flechas, OK, volver, menú, menú contextual, volumen +, volumen − y silencio.

Los reproductores se leen cada 5 segundos (ajustable); solo se envía a Gladys lo que cambia.

## Configuración

1. En cada reproductor, anote su dirección IP en **Ajustes → Red** y, si es posible, resérvela en su router (DHCP).
2. En Gladys, abra la **Configuración** de la integración e introduzca la dirección de hasta tres reproductores. El
   puerto es el 9529, el de la API de Zidoo; introduzca `dirección:puerto` solo si el suyo es otro.
3. La **dirección MAC** es opcional: la integración la lee del reproductor la primera vez que responde y la
   conserva. Introdúzcala si el reproductor está apagado al configurarlo. El encendido por red solo funciona por
   cable, y en algunos modelos debe permitirse en los ajustes del reproductor.
4. Elija el **intervalo de lectura**, lo que hace el **apagado** (espera o apagado completo) y el **idioma de los
   nombres** (funciones, textos), y guarde. Pulse **Probar los reproductores**.
5. En **Descubrir**, añada los reproductores a Gladys.

No hay nada que activar ni cuenta: la API no pide contraseña. Durante la instalación, Gladys le pide autorizar el
**encendido por red**: el paquete mágico lo envía Gladys, el contenedor de la integración no puede difundir en su
red.

## Acciones

- **Probar los reproductores**: pide a cada reproductor configurado su modelo y su firmware, o indica cuáles no
  responden.

## Escenas

Disparadores:

- **Reproducción iniciada**: el reproductor inicia un vídeo o una música, o pasa al siguiente. Filtro por
  reproductor y por medio (vídeo, música). Variables: título, medio, nombre del reproductor.
- **Reproducción terminada**: el reproductor sale de la reproducción (fin, parada, vuelta al menú, apagado). Mismos
  filtros y variables.

Acciones:

- **Pulsar una tecla**: envía una tecla del mando Zidoo (encender por la red, espera, apagado, inicio, subtítulos,
  pista de audio, teclas de color, aplicación Películas o Música…).
- **Abrir una aplicación**: abre una aplicación Android instalada en el reproductor por su nombre de paquete, por
  ejemplo `com.netflix.ninja` para Netflix.

## Panel

El widget **Zidoo** muestra lo que reproduce el reproductor, la posición y cuatro botones por prioridad:
reproducir/pausa y detener durante una reproducción, luego volumen − y volumen +, luego encendido. Los botones de
volumen y de encendido pueden ocultarse en los ajustes del widget.

## Límites

- La API no da nivel de volumen para el reproductor de vídeo: volumen y silencio son teclas, no un control
  deslizante.
- Sin carátula, sin navegación por la biblioteca, sin búsqueda, sin reproducción de un archivo desde Gladys.
- El estado de una aplicación de streaming (Netflix, YouTube…) no se informa: solo el de los reproductores de vídeo
  y música del Zidoo.
- El reproductor no avisa de nada: los cambios se ven en la lectura siguiente.
- Los reproductores protegidos por contraseña (autenticación de la API) no son compatibles.

## Solución de problemas

- **Apagado (no responde)**: el reproductor está apagado, en espera, desenchufado, o su dirección ha cambiado.
  Compruébela en **Ajustes → Red** y en la configuración.
- **Encender no hace nada**: compruebe la dirección MAC (la del puerto por cable), que el reproductor está
  conectado por cable y que el encendido por red está permitido en sus ajustes. Los modelos antiguos (Z9S) no se
  despiertan por la red.
- **«Dirección MAC desconocida»**: el reproductor no ha respondido desde el inicio de la integración: introduzca su
  dirección MAC en la configuración.
- **Una tecla no hace nada**: algunas teclas solo actúan en ciertas pantallas o modelos.
- Más detalles en los registros: inicie la integración con `LOG_LEVEL=debug`.
