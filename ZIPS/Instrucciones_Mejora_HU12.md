# Cómo aplicar la mejora HU12 a Miga & Miel

**Preparado con base en el `index.html` actual de GitHub, consultado el 15/11/2026.**

1. En GitHub abre el repositorio `FranSpiller/miga-miel-pasteleria`, entra a `index.html`, pulsa **Raw** y descarga el archivo actual (o descarga ZIP del repositorio).
2. Haz doble clic en `Aplicar_Mejora_HU12.html`, que abrirá una página local en Chrome o Edge.
3. Selecciona el **index.html actual**. Presiona **Generar index.html actualizado**. Se descargará otro `index.html` sin modificar el original.
4. En tu copia local del proyecto, guarda un respaldo del index original y reemplázalo con el archivo nuevo. Conserva la carpeta `img`.
5. Abre el proyecto desde VS Code con Live Server. Ve a Administración > Pedidos e ingresa con el usuario de demostración.
6. Busca el pedido ficticio `PA-1002` si aparece; tiene estado «En preparación» y permite pulsar **← Etapa anterior** para regresar a «Confirmado». La acción solicita confirmación. Actualiza la página y verifica que persista el cambio. Luego usa «Siguiente etapa» para volver a avanzar.
7. En GitHub, sube el `index.html` actualizado y registra el commit: **HU12: corregir estado de pedidos con etapa anterior**.
8. Guarda 2–3 capturas y el enlace al commit para la BiWeekly Meeting 4.

**Importante:** La conexión automática a GitHub no tiene permisos de escritura, por eso no se subió el código directamente. El parche evita sobrescribir las funciones nuevas del proyecto al requerir el `index.html` descargado del repositorio. No se han ejecutado pruebas en navegador del código nuevo; hay que realizarlas.
