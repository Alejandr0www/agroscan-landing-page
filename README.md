# AgroScan
Avance de la landing page del proyecto de IHC y Tecnologías Móviles (UPC, NRC 16728). AgroScan propone identificar posibles plagas en hojas de papa y maíz desde el celular, incluso en zonas sin señal.

## Equipo
Joseph Nathan Estrella Requena, Jhorman Lopez Panaifo, Patrick Andre Ramos Lirion, Enzo Enrique Rojas Crispin, Jose Alejandro Tello Lima y Bertha María Ladis Morales Espinoza.

## Personas a quienes se dirige
- Agricultores de papa y maíz que necesitan orientación en el campo.
- Técnicos extensionistas que registran inspecciones por parcela.
- Cooperativas que coordinan alertas y seguimiento de brotes.

## Características
La aplicación propuesta contempla diagnóstico offline, resultados por voz en español y quechua, modos Sol y guantes, registro de inspecciones y alertas para cooperativas. La landing implementa navegación adaptable, ejemplos interactivos de ambos cultivos y preguntas frecuentes. La demo utiliza resultados fijos e ilustraciones locales. El prototipo todavía no distribuye una aplicación móvil.

## Abrir en WebStorm
1. Descomprime el ZIP y abre la carpeta AgroScan desde File > Open.
2. Abre public/index.html y selecciona Open in Browser. No necesitas instalar paquetes.
3. Los estilos se encuentran en public/assets/styles y el comportamiento en public/assets/scripts.

## Trabajo en equipo
main conserva el avance integrado. develop reúne las funcionalidades. Para iniciar otra tarea usa `git switch develop` y `git switch -c feature/nombre-de-la-tarea`. Integra la rama mediante un pull request hacia develop.
xd


## Panel web de demostración
La landing (public/index.html) conserva el acceso y registro. Después de ingresar se abre public/dashboard.html a pantalla completa. Los tres perfiles tienen navegación y tareas distintas: agricultor (riesgo, análisis y consultas), técnico (inspecciones y análisis), cooperativa (seguimiento y avisos locales). La sesión usa sessionStorage y los datos de prueba se conservan por cuenta en localStorage. No hay autenticación de servidor, sincronización entre usuarios ni análisis real de fotografías. Usar solo datos ficticios.
