
const express = require('express');
const pool = require('./db');
const path = require('path');
const session = require('express-session');
const authRoutes = require('./auth');
const multer = require('multer');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());


// Configurar las sesiones de usuarios
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 1000 * 60 * 60 * 2
    }
}));

// Conectar las rutas de autenticación
app.use('/api/auth', authRoutes);



// Mostrar la página principal de Miga & Miel
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// Permitir cargar las fotografías del catálogo
app.use('/img', express.static(
    path.join(__dirname, '..', 'img')
));


// Consultar los pasteles disponibles desde MySQL
app.get('/api/productos', async (req, res) => {
    try {
        const [productos] = await pool.query(`

SELECT
    id,
    nombre,
    categoria,
    descripcion,
    precio_base,
    imagen,
    activo,
    eliminado
FROM productos
ORDER BY id

        `);

        res.json(productos);

    } catch (error) {
        console.error('Error al consultar productos:', error.message);

        res.status(500).json({
            error: 'No se pudieron obtener los productos'
        });
    }
});


// Actualizar precio de un pastel en MySQL
app.put('/api/productos/:id/precio', async (req, res) => {

    // Verificar que sea administrador
    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para modificar productos.'
        });
    }

    const id = Number(req.params.id);
    const precio = Number(req.body.precio_base);

    // Validar datos
    if (!Number.isInteger(id) || id <= 0 ||
        req.body.precio_base == null ||
        !Number.isFinite(precio) ||
        precio <= 0 || precio > 1000000) {
        return res.status(400).json({
            error: 'ID o precio inválido.'
        });
    }

    try {
        const [resultado] = await pool.execute(
            `UPDATE productos
             SET precio_base = ?
             WHERE id = ? AND eliminado = 0`,
            [Math.round(precio * 100) / 100, id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'Producto no encontrado.'
            });
        }

        res.json({
            mensaje: 'Precio actualizado en MySQL.',
            id,
            precio_base: Math.round(precio * 100) / 100
        });

    } catch (error) {
        console.error('Error al actualizar precio:', error.message);

        res.status(500).json({
            error: 'No se pudo actualizar el precio.'
        });
    }
});


// Actualizar los datos completos de un pastel en MySQL
app.put('/api/productos/:id', async (req, res) => {
    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para editar productos.'
        });
    }

    const id = Number(req.params.id);
    const { nombre, categoria, descripcion, precio_base } = req.body;

    const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
    const descripcionLimpia = typeof descripcion === 'string'
        ? descripcion.trim() : '';
    const precio = Number(precio_base);

    if (
        !Number.isInteger(id) || id <= 0 ||
        !nombreLimpio || nombreLimpio.length > 80 ||
        !descripcionLimpia || descripcionLimpia.length > 300 ||
        !['Clásicos', 'Frutales', 'Especiales'].includes(categoria) ||
        precio_base == null ||
        !Number.isInteger(precio) || precio < 1 || precio > 1000000
    ) {
        return res.status(400).json({
            error: 'Los datos del pastel no son válidos.'
        });
    }

    try {
        const [resultado] = await pool.execute(
            `UPDATE productos
       SET nombre = ?, categoria = ?, descripcion = ?, precio_base = ?
       WHERE id = ? AND eliminado = 0`,
            [nombreLimpio, categoria, descripcionLimpia, precio, id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'No se encontró el pastel.'
            });
        }

        res.json({
            mensaje: 'Datos del pastel guardados en MySQL.',
            id
        });

    } catch (error) {
        console.error('Error al editar pastel:', error.message);
        res.status(500).json({
            error: 'No fue posible guardar los cambios.'
        });
    }
});


// Activar o desactivar un pastel en MySQL
app.put('/api/productos/:id/activo', async (req, res) => {
    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para modificar productos.'
        });
    }

    const id = Number(req.params.id);
    const activo = req.body?.activo;

    if (
        !Number.isInteger(id) ||
        id <= 0 ||
        typeof activo !== 'boolean'
    ) {
        return res.status(400).json({
            error: 'Datos inválidos.'
        });
    }

    try {
        const [resultado] = await pool.execute(
            `UPDATE productos
       SET activo = ?
       WHERE id = ? AND eliminado = 0`,
            [activo ? 1 : 0, id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'Pastel no encontrado.'
            });
        }

        res.json({
            mensaje: 'Disponibilidad actualizada en MySQL.',
            id,
            activo
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'No se pudo actualizar la disponibilidad.'
        });
    }
});



// HU09 - Agregar pasteles con fotografía en MySQL

const carpetaFotos = path.join(__dirname, '..', 'img', 'uploads');

fs.mkdirSync(carpetaFotos, { recursive: true });

const subirFoto = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, carpetaFotos);
        },
        filename: (req, file, cb) => {
            const extension = path.extname(file.originalname).toLowerCase();
            cb(null, `${crypto.randomUUID()}${extension}`);
        }
    }),
    limits: {
        fileSize: 8 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const permitidas = ['.jpg', '.jpeg', '.jfif', '.png', '.webp'];
        const tipos = ['image/jpeg', 'image/png', 'image/webp'];

        if (!permitidas.includes(extension) ||
            !tipos.includes(file.mimetype)) {
            return cb(new Error('La fotografía debe ser JPG, PNG o WebP.'));
        }

        cb(null, true);
    }
}).single('imagen');

app.post('/api/productos', (req, res) => {

    // Verificar que sea administrador
    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para agregar pasteles.'
        });
    }

    subirFoto(req, res, async (errorSubida) => {

        if (errorSubida) {
            return res.status(400).json({
                error: errorSubida.code === 'LIMIT_FILE_SIZE'
                    ? 'La fotografía supera los 8 MB.'
                    : errorSubida.message
            });
        }

        const nombre = String(req.body.nombre || '').trim();
        const categoria = req.body.categoria;
        const descripcion = String(req.body.descripcion || '').trim();
        const precio = Number(req.body.precio_base);

        // Eliminar fotografía si ocurre un error
        const eliminarFotoTemporal = () => {
            if (req.file) {
                fs.unlink(req.file.path, () => { });
            }
        };

        // Validar los datos recibidos
        if (
            !nombre ||
            nombre.length > 80 ||
            !descripcion ||
            descripcion.length > 300 ||
            !['Clásicos', 'Frutales', 'Especiales'].includes(categoria) ||
            req.body.precio_base == null ||
            !Number.isInteger(precio) ||
            precio < 1 ||
            precio > 1000000 ||
            !req.file
        ) {
            eliminarFotoTemporal();

            return res.status(400).json({
                error: 'Revisa los datos y selecciona una fotografía válida.'
            });
        }

        const rutaImagen = `img/uploads/${req.file.filename}`;

        try {

            // Registrar el pastel en MySQL
            const [resultado] = await pool.execute(
                `INSERT INTO productos
                (nombre, categoria, descripcion, precio_base, imagen, activo, eliminado)
                VALUES (?, ?, ?, ?, ?, 1, 0)`,
                [
                    nombre,
                    categoria,
                    descripcion,
                    precio,
                    rutaImagen
                ]
            );

            // Devolver el producto registrado
            res.status(201).json({
                mensaje: 'Pastel agregado correctamente a MySQL.',
                producto: {
                    id: resultado.insertId,
                    nombre,
                    categoria,
                    descripcion,
                    precio_base: precio,
                    imagen: rutaImagen,
                    activo: true,
                    eliminado: false
                }
            });

        } catch (error) {

            eliminarFotoTemporal();

            console.error('Error al agregar pastel:', error.message);

            res.status(500).json({
                error: 'No se pudo guardar el pastel en MySQL.'
            });
        }
    });
});


// HU09 - Eliminar pasteles del catálogo en MySQL
app.delete('/api/productos/:id', async (req, res) => {

    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para eliminar productos.'
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: 'Identificador de producto inválido.'
        });
    }

    try {
        const [resultado] = await pool.execute(
            `UPDATE productos
             SET eliminado = 1, activo = 0
             WHERE id = ? AND eliminado = 0`,
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'No se encontró el pastel.'
            });
        }

        res.json({
            mensaje: 'Pastel eliminado del catálogo en MySQL.',
            id
        });

    } catch (error) {
        console.error('Error al eliminar pastel:', error.message);

        res.status(500).json({
            error: 'No se pudo eliminar el pastel.'
        });
    }
});


// HU09 - Cambiar fotografía de un pastel existente
app.put('/api/productos/:id/imagen', (req, res) => {

    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para cambiar fotografías.'
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            error: 'Identificador inválido.'
        });
    }

    subirFoto(req, res, async (errorSubida) => {

        if (errorSubida) {
            return res.status(400).json({
                error: errorSubida.code === 'LIMIT_FILE_SIZE'
                    ? 'La fotografía supera los 8 MB.'
                    : errorSubida.message
            });
        }

        if (!req.file) {
            return res.status(400).json({
                error: 'Selecciona una fotografía.'
            });
        }

        const rutaImagen = `img/uploads/${req.file.filename}`;

        try {
            const [resultado] = await pool.execute(
                `UPDATE productos
                 SET imagen = ?
                 WHERE id = ? AND eliminado = 0`,
                [rutaImagen, id]
            );

            if (resultado.affectedRows === 0) {
                fs.unlink(req.file.path, () => { });

                return res.status(404).json({
                    error: 'Pastel no encontrado.'
                });
            }

            res.json({
                mensaje: 'Fotografía actualizada en MySQL.',
                id,
                imagen: rutaImagen
            });

        } catch (error) {
            fs.unlink(req.file.path, () => { });

            console.error('Error al cambiar fotografía:', error.message);

            res.status(500).json({
                error: 'No se pudo actualizar la fotografía.'
            });
        }
    });
});


// HU - Registrar pedidos y personalizaciones en MySQL
app.post('/api/pedidos', async (req, res) => {

    const {
        nombre, telefono, producto_id, tamano,
        sabor, relleno, decoracion, mensaje,
        notas, fecha_entrega
    } = req.body || {};

    const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
    const telefonoLimpio = typeof telefono === 'string'
        ? telefono.replace(/\s/g, '') : '';
    const productoId = Number(producto_id);

    const tamanos = ['Chico', 'Mediano', 'Grande'];
    const sabores = ['Vainilla', 'Chocolate', 'Red velvet', 'Limón'];
    const rellenos = ['Fresa', 'Chocolate', 'Dulce de leche', 'Crema de vainilla'];
    const decoraciones = ['Clásica', 'Minimalista', 'Flores', 'Temática'];

    const fechaValida = typeof fecha_entrega === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(fecha_entrega) &&
        !Number.isNaN(Date.parse(fecha_entrega)) &&
        new Date(fecha_entrega).toISOString().slice(0, 10) === fecha_entrega;

    if (
        !nombreLimpio || nombreLimpio.length > 120 ||
        !/^\d{10}$/.test(telefonoLimpio) ||
        !Number.isInteger(productoId) || productoId <= 0 ||
        !tamanos.includes(tamano) ||
        !sabores.includes(sabor) ||
        !rellenos.includes(relleno) ||
        !decoraciones.includes(decoracion) ||
        typeof mensaje !== 'string' || mensaje.length > 255 ||
        typeof notas !== 'string' || notas.length > 2000 ||
        !fechaValida
    ) {
        return res.status(400).json({
            error: 'Revisa los datos del pedido.'
        });
    }

    let conexion;

    try {
        conexion = await pool.getConnection();
        await conexion.beginTransaction();

        // Verificar que el producto exista y esté disponible
        const [productos] = await conexion.execute(
            `SELECT id, precio_base
             FROM productos
             WHERE id = ? AND activo = 1 AND eliminado = 0`,
            [productoId]
        );

        if (!productos.length) {
            await conexion.rollback();
            return res.status(400).json({
                error: 'El pastel seleccionado ya no está disponible.'
            });
        }

        // Verificar fechas bloqueadas en MySQL
        const [fechas] = await conexion.execute(
            `SELECT id FROM fechas_bloqueadas
             WHERE fecha = ? LIMIT 1`,
            [fecha_entrega]
        );

        if (fechas.length) {
            await conexion.rollback();
            return res.status(400).json({
                error: 'La fecha seleccionada no está disponible.'
            });
        }

        // Calcular el precio estimado en el servidor
        const precioBase = Number(productos[0].precio_base);
        const extraTamano = {
            Chico: 0,
            Mediano: 200,
            Grande: 430
        }[tamano];

        const extraDecoracion = decoracion === 'Temática' ? 150 : 0;
        const estimado = precioBase + extraTamano + extraDecoracion;

        // Buscar si el cliente ya existe
        const [clientes] = await conexion.execute(
            `SELECT id FROM clientes
             WHERE telefono = ? AND nombre = ?
             LIMIT 1`,
            [telefonoLimpio, nombreLimpio]
        );

        let clienteId;

        if (clientes.length) {
            clienteId = clientes[0].id;
        } else {
            const [nuevoCliente] = await conexion.execute(
                `INSERT INTO clientes (nombre, telefono)
                 VALUES (?, ?)`,
                [nombreLimpio, telefonoLimpio]
            );

            clienteId = nuevoCliente.insertId;
        }

        // Crear folio único para el pedido
        const folio = 'PA-' +
            crypto.randomBytes(6).toString('hex').toUpperCase();

        // Guardar pedido
        const [nuevoPedido] = await conexion.execute(
            `INSERT INTO pedidos
             (folio, cliente_id, producto_id, fecha_entrega,
              precio_estimado, estado, notas)
             VALUES (?, ?, ?, ?, ?, 'Solicitud recibida', ?)`,
            [
                folio,
                clienteId,
                productoId,
                fecha_entrega,
                estimado,
                notas.trim()
            ]
        );

        // Guardar personalización
        await conexion.execute(
            `INSERT INTO personalizaciones
             (pedido_id, tamano, sabor, relleno,
              decoracion, mensaje)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                nuevoPedido.insertId,
                tamano,
                sabor,
                relleno,
                decoracion,
                mensaje.trim()
            ]
        );

        await conexion.commit();

        res.status(201).json({
            mensaje: 'Pedido registrado correctamente en MySQL.',
            folio,
            pedido_id: nuevoPedido.insertId,
            precio_estimado: estimado,
            estado: 'Solicitud recibida'
        });

    } catch (error) {
        if (conexion) {
            await conexion.rollback();
        }

        console.error('Error al registrar pedido:', error.message);

        res.status(500).json({
            error: 'No se pudo registrar el pedido.'
        });

    } finally {
        if (conexion) {
            conexion.release();
        }
    }
});


// HU - Consultar pedido por folio y teléfono desde MySQL
app.post('/api/pedidos/consultar', async (req, res) => {

    const folio = String(req.body?.folio || '')
        .trim()
        .toUpperCase();

    const telefono = String(req.body?.telefono || '')
        .replace(/\s/g, '');

    // Validar los datos
    if (
        !/^PA-[A-Z0-9]{1,16}$/.test(folio) ||
        !/^\d{10}$/.test(telefono)
    ) {
        return res.status(400).json({
            error: 'Ingresa un folio y un teléfono válidos.'
        });
    }

    try {
        const [pedidos] = await pool.execute(
            `SELECT
                p.folio,
                p.producto_id,
                p.precio_estimado,
                p.estado,
                p.notas,
                DATE_FORMAT(p.fecha_entrega, '%Y-%m-%d') AS fecha_entrega,
                DATE_FORMAT(p.fecha_solicitud, '%Y-%m-%d') AS fecha_solicitud,
                c.nombre,
                c.telefono,
                pe.tamano,
                pe.sabor,
                pe.relleno,
                pe.decoracion,
                pe.mensaje,
                co.monto AS cotizacion,
                co.aceptada AS cotizacion_aceptada
             FROM pedidos p
             INNER JOIN clientes c
                ON p.cliente_id = c.id
             INNER JOIN personalizaciones pe
                ON pe.pedido_id = p.id
             LEFT JOIN cotizaciones co
                ON co.pedido_id = p.id
             WHERE p.folio = ?
               AND c.telefono = ?
             LIMIT 1`,
            [folio, telefono]
        );

        if (pedidos.length === 0) {
            return res.status(404).json({
                error: 'No encontramos un pedido con esos datos.'
            });
        }

        const p = pedidos[0];

        res.json({
            pedido: {
                id: p.folio,
                productId: p.producto_id,
                name: p.nombre,
                phone: p.telefono,
                size: p.tamano,
                flavor: p.sabor,
                filling: p.relleno,
                decor: p.decoracion,
                message: p.mensaje || '',
                notes: p.notas || '',
                date: p.fecha_entrega,
                created: p.fecha_solicitud,
                estimate: Number(p.precio_estimado),
                quote: p.cotizacion === null
                    ? null
                    : Number(p.cotizacion),
                quoteAccepted: Boolean(p.cotizacion_aceptada),
                status: p.estado
            }
        });

    } catch (error) {
        console.error('Error al consultar pedido:', error.message);

        res.status(500).json({
            error: 'No se pudo consultar el pedido.'
        });
    }
});


// HU - Guardar cotizaciones en MySQL
app.post('/api/admin/pedidos/:folio/cotizacion', async (req, res) => {

    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'Debes iniciar sesión como administrador.'
        });
    }

    const folio = String(req.params.folio).trim().toUpperCase();
    const monto = Number(req.body?.monto);

    if (
        !/^PA-[A-Z0-9]{1,16}$/.test(folio) ||
        req.body?.monto == null ||
        !Number.isInteger(monto) ||
        monto < 1 ||
        monto > 1000000
    ) {
        return res.status(400).json({
            error: 'Folio o monto inválido.'
        });
    }

    let conexion;

    try {
        conexion = await pool.getConnection();
        await conexion.beginTransaction();

        // Buscar y bloquear el pedido durante la operación
        const [pedidos] = await conexion.execute(
            `SELECT id, estado
             FROM pedidos
             WHERE folio = ?
             FOR UPDATE`,
            [folio]
        );

        if (pedidos.length === 0) {
            await conexion.rollback();
            return res.status(404).json({
                error: 'El pedido no existe en MySQL.'
            });
        }

        if (!['Solicitud recibida', 'Cotización enviada']
            .includes(pedidos[0].estado)) {
            await conexion.rollback();
            return res.status(409).json({
                error: 'Este pedido ya no admite cotizaciones.'
            });
        }

        const pedidoId = pedidos[0].id;

        // Crear o actualizar la cotización
        await conexion.execute(
            `INSERT INTO cotizaciones
                (pedido_id, monto, aceptada)
             VALUES (?, ?, 0)
             ON DUPLICATE KEY UPDATE
                monto = ?,
                aceptada = 0,
                fecha_cotizacion = CURRENT_TIMESTAMP,
                fecha_aceptacion = NULL`,
            [pedidoId, monto, monto]
        );

        // Actualizar el estado del pedido
        await conexion.execute(
            `UPDATE pedidos
             SET estado = 'Cotización enviada'
             WHERE id = ?`,
            [pedidoId]
        );

        await conexion.commit();

        res.json({
            mensaje: 'Cotización guardada en MySQL.',
            folio,
            monto,
            estado: 'Cotización enviada'
        });

    } catch (error) {
        if (conexion) await conexion.rollback();

        console.error('Error al cotizar:', error.message);

        res.status(500).json({
            error: 'No se pudo guardar la cotización.'
        });

    } finally {
        if (conexion) conexion.release();
    }
});


// Aceptar cotización de un pedido desde MySQL
app.post('/api/pedidos/aceptar-cotizacion', async (req, res) => {

    const folio = String(req.body?.folio || '')
        .trim()
        .toUpperCase();

    const telefono = String(req.body?.telefono || '')
        .replace(/\s/g, '');

    if (
        !/^PA-[A-Z0-9]{1,16}$/.test(folio) ||
        !/^\d{10}$/.test(telefono)
    ) {
        return res.status(400).json({
            error: 'Folio o teléfono inválido.'
        });
    }

    let conexion;

    try {
        conexion = await pool.getConnection();
        await conexion.beginTransaction();

        // Buscar el pedido y comprobar que pertenece al cliente
        const [pedidos] = await conexion.execute(
            `SELECT
                p.id AS pedido_id,
                p.estado,
                co.id AS cotizacion_id,
                co.aceptada
             FROM pedidos p
             INNER JOIN clientes c
                 ON p.cliente_id = c.id
             INNER JOIN cotizaciones co
                 ON co.pedido_id = p.id
             WHERE p.folio = ?
               AND c.telefono = ?
             LIMIT 1
             FOR UPDATE`,
            [folio, telefono]
        );

        if (pedidos.length === 0) {
            await conexion.rollback();

            return res.status(404).json({
                error: 'Pedido o cotización no encontrados.'
            });
        }

        const pedido = pedidos[0];

        if (
            Number(pedido.aceptada) === 1 ||
            pedido.estado !== 'Cotización enviada'
        ) {
            await conexion.rollback();

            return res.status(409).json({
                error: 'La cotización ya fue aceptada o no está disponible.'
            });
        }

        // Marcar la cotización como aceptada
        await conexion.execute(
            `UPDATE cotizaciones
             SET aceptada = 1,
                 fecha_aceptacion = NOW()
             WHERE id = ?`,
            [pedido.cotizacion_id]
        );

        // Confirmar el pedido
        await conexion.execute(
            `UPDATE pedidos
             SET estado = 'Confirmado'
             WHERE id = ?`,
            [pedido.pedido_id]
        );

        // Registrar el cambio en el historial
        await conexion.execute(
            `INSERT INTO historial_estados
             (pedido_id, usuario_id, estado_anterior,
              estado_nuevo, observaciones)
             VALUES (?, NULL, ?, ?, ?)`,
            [
                pedido.pedido_id,
                pedido.estado,
                'Confirmado',
                'Cotización aceptada por el cliente.'
            ]
        );

        await conexion.commit();

        res.json({
            mensaje: 'Cotización aceptada correctamente.',
            folio,
            quoteAccepted: true,
            estado: 'Confirmado'
        });

    } catch (error) {
        if (conexion) await conexion.rollback();

        console.error('Error al aceptar cotización:', error.message);

        res.status(500).json({
            error: 'No se pudo aceptar la cotización.'
        });

    } finally {
        if (conexion) conexion.release();
    }
});


// Consultar todos los pedidos para el panel administrativo
app.get('/api/admin/pedidos', async (req, res) => {

    // Permitir el acceso únicamente al administrador
    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para consultar pedidos.'
        });
    }

    try {
        const [filas] = await pool.query(`
            SELECT
                p.folio,
                p.producto_id,
                p.precio_estimado,
                p.estado,
                p.notas,
                DATE_FORMAT(p.fecha_entrega, '%Y-%m-%d') AS fecha_entrega,
                DATE_FORMAT(p.fecha_solicitud, '%Y-%m-%d') AS fecha_solicitud,
                c.nombre,
                c.telefono,
                pe.tamano,
                pe.sabor,
                pe.relleno,
                pe.decoracion,
                pe.mensaje,
                co.monto AS cotizacion,
                co.aceptada AS cotizacion_aceptada
            FROM pedidos p
            INNER JOIN clientes c
                ON p.cliente_id = c.id
            LEFT JOIN personalizaciones pe
                ON pe.pedido_id = p.id
            LEFT JOIN cotizaciones co
                ON co.pedido_id = p.id
            ORDER BY p.id DESC
        `);

        // Convertir los datos al formato utilizado por index.html
        const pedidos = filas.map(p => ({
            id: p.folio,
            productId: Number(p.producto_id),
            name: p.nombre,
            phone: p.telefono,
            size: p.tamano || '',
            flavor: p.sabor || '',
            filling: p.relleno || '',
            decor: p.decoracion || '',
            message: p.mensaje || '',
            notes: p.notas || '',
            date: p.fecha_entrega,
            created: p.fecha_solicitud,
            estimate: Number(p.precio_estimado),
            quote: p.cotizacion === null
                ? null
                : Number(p.cotizacion),
            quoteAccepted: Boolean(p.cotizacion_aceptada),
            status: p.estado
        }));

        res.json({
            mensaje: 'Pedidos obtenidos desde MySQL.',
            total: pedidos.length,
            pedidos
        });

    } catch (error) {
        console.error('Error al consultar pedidos:', error.message);

        res.status(500).json({
            error: 'No se pudieron consultar los pedidos.'
        });
    }
});


// Actualizar el estado de los pedidos en MySQL
app.put('/api/admin/pedidos/:folio/estado', async (req, res) => {

    // Solo el administrador puede cambiar estados
    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'No tienes permisos para cambiar estados.'
        });
    }

    const folio = String(req.params.folio).trim().toUpperCase();
    const accion = req.body?.accion;

    const estados = [
        'Confirmado',
        'En preparación',
        'Listo para recoger',
        'Entregado'
    ];

    if (
        !/^PA-[A-Z0-9]{1,16}$/.test(folio) ||
        !['avanzar', 'retroceder'].includes(accion)
    ) {
        return res.status(400).json({
            error: 'Folio o acción inválidos.'
        });
    }

    let conexion;

    try {
        conexion = await pool.getConnection();
        await conexion.beginTransaction();

        // Buscar el pedido en MySQL
        const [pedidos] = await conexion.execute(
            `SELECT id, estado
             FROM pedidos
             WHERE folio = ?
             FOR UPDATE`,
            [folio]
        );

        if (pedidos.length === 0) {
            await conexion.rollback();
            return res.status(404).json({
                error: 'Pedido no encontrado.'
            });
        }

        const pedido = pedidos[0];
        const posicion = estados.indexOf(pedido.estado);

        if (posicion === -1) {
            await conexion.rollback();
            return res.status(409).json({
                error: 'El pedido todavía no está confirmado.'
            });
        }

        // Calcular la nueva etapa
        const nuevaPosicion = accion === 'avanzar'
            ? posicion + 1
            : posicion - 1;

        if (
            nuevaPosicion < 0 ||
            nuevaPosicion >= estados.length
        ) {
            await conexion.rollback();
            return res.status(409).json({
                error: 'No es posible realizar ese cambio de etapa.'
            });
        }

        const nuevoEstado = estados[nuevaPosicion];

        // Guardar el nuevo estado
        await conexion.execute(
            `UPDATE pedidos
             SET estado = ?
             WHERE id = ?`,
            [nuevoEstado, pedido.id]
        );

        // Registrar el cambio en el historial
        await conexion.execute(
            `INSERT INTO historial_estados
             (pedido_id, usuario_id, estado_anterior,
              estado_nuevo, observaciones)
             VALUES (?, ?, ?, ?, ?)`,
            [
                pedido.id,
                req.session.usuario.id,
                pedido.estado,
                nuevoEstado,
                accion === 'avanzar'
                    ? 'Avance realizado por administración.'
                    : 'Corrección de etapa por administración.'
            ]
        );

        await conexion.commit();

        res.json({
            mensaje: 'Estado actualizado en MySQL.',
            folio,
            estado_anterior: pedido.estado,
            estado: nuevoEstado
        });

    } catch (error) {
        if (conexion) await conexion.rollback();

        console.error('Error al cambiar estado:', error.message);

        res.status(500).json({
            error: 'No se pudo actualizar el pedido.'
        });

    } finally {
        if (conexion) conexion.release();
    }
});


// Consultar las fechas bloqueadas desde MySQL
app.get('/api/fechas-bloqueadas', async (req, res) => {
    try {
        const [filas] = await pool.query(`
            SELECT DATE_FORMAT(fecha, '%Y-%m-%d') AS fecha
            FROM fechas_bloqueadas
            ORDER BY fecha ASC
        `);

        res.set('Cache-Control', 'no-store');

        res.json({
            fechas: filas.map(fila => fila.fecha)
        });

    } catch (error) {
        console.error('Error al consultar fechas:', error.message);
        res.status(500).json({
            error: 'No se pudieron consultar las fechas bloqueadas.'
        });
    }
});

// Fecha mínima permitida: dos días de anticipación
function fechaMinimaRecoleccion() {
    const hoy = new Date();
    hoy.setDate(hoy.getDate() + 2);

    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
}

// Bloquear una fecha desde Administración
app.post('/api/admin/fechas-bloqueadas', async (req, res) => {

    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'Debes iniciar sesión como administrador.'
        });
    }

    const fecha = String(req.body?.fecha || '').trim();

    const fechaValida =
        /^\d{4}-\d{2}-\d{2}$/.test(fecha) &&
        !Number.isNaN(Date.parse(fecha + 'T12:00:00'));

    if (!fechaValida || fecha < fechaMinimaRecoleccion()) {
        return res.status(400).json({
            error: 'Selecciona una fecha futura válida.'
        });
    }

    try {
        await pool.execute(
            `INSERT INTO fechas_bloqueadas (fecha, motivo)
             VALUES (?, ?)`,
            [fecha, 'Fecha bloqueada desde Administración']
        );

        res.status(201).json({
            mensaje: 'Fecha bloqueada en MySQL.',
            fecha
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'Esta fecha ya está bloqueada.'
            });
        }

        console.error('Error al bloquear fecha:', error.message);

        res.status(500).json({
            error: 'No se pudo bloquear la fecha.'
        });
    }
});

// Desbloquear una fecha desde Administración
app.delete('/api/admin/fechas-bloqueadas/:fecha', async (req, res) => {

    if (req.session?.usuario?.rol !== 'administrador') {
        return res.status(403).json({
            error: 'Debes iniciar sesión como administrador.'
        });
    }

    const fecha = req.params.fecha;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return res.status(400).json({
            error: 'Fecha inválida.'
        });
    }

    try {
        const [resultado] = await pool.execute(
            `DELETE FROM fechas_bloqueadas
             WHERE fecha = ?`,
            [fecha]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                error: 'La fecha no estaba bloqueada.'
            });
        }

        res.json({
            mensaje: 'Fecha desbloqueada en MySQL.',
            fecha
        });

    } catch (error) {
        console.error('Error al desbloquear fecha:', error.message);

        res.status(500).json({
            error: 'No se pudo desbloquear la fecha.'
        });
    }
});


// Registrar un pago simulado en MySQL
app.post('/api/pedidos/pago-simulado', async (req, res) => {

    const folio = String(req.body?.folio || '')
        .trim()
        .toUpperCase();

    const telefono = String(req.body?.telefono || '')
        .replace(/\s/g, '');

    const metodo = req.body?.metodo;

    if (
        !/^PA-[A-Z0-9]{1,16}$/.test(folio) ||
        !/^\d{10}$/.test(telefono) ||
        !['tarjeta_simulada', 'transferencia_simulada'].includes(metodo)
    ) {
        return res.status(400).json({
            error: 'Datos del pago inválidos.'
        });
    }

    let conexion;

    try {
        conexion = await pool.getConnection();
        await conexion.beginTransaction();

        // Buscar el pedido, su cliente y la cotización
        const [pedidos] = await conexion.execute(
            `SELECT
                p.id,
                p.estado,
                co.monto,
                co.aceptada
             FROM pedidos p
             INNER JOIN clientes c
                 ON p.cliente_id = c.id
             INNER JOIN cotizaciones co
                 ON co.pedido_id = p.id
             WHERE p.folio = ?
               AND c.telefono = ?
             FOR UPDATE`,
            [folio, telefono]
        );

        if (pedidos.length === 0) {
            await conexion.rollback();

            return res.status(404).json({
                error: 'Pedido no encontrado.'
            });
        }

        const pedido = pedidos[0];

        // No permitir pagar sin aceptar la cotización
        if (!pedido.aceptada) {
            await conexion.rollback();

            return res.status(409).json({
                error: 'Primero debes aceptar la cotización.'
            });
        }

        if (pedido.estado === 'Entregado') {
            await conexion.rollback();

            return res.status(409).json({
                error: 'El pedido ya fue entregado.'
            });
        }

        // Revisar que no exista otro pago para el pedido
        const [pagos] = await conexion.execute(
            `SELECT id, estado
             FROM pagos
             WHERE pedido_id = ?
             FOR UPDATE`,
            [pedido.id]
        );

        if (pagos.length > 0) {
            await conexion.rollback();

            return res.status(409).json({
                error: 'Este pedido ya tiene un pago registrado.'
            });
        }

        const monto = Number(pedido.monto);

        if (!Number.isFinite(monto) || monto <= 0) {
            await conexion.rollback();

            return res.status(409).json({
                error: 'La cotización no tiene un monto válido.'
            });
        }

        // Referencia ficticia: no representa una operación bancaria
        const referencia = 'DEMO-' +
            require('node:crypto')
                .randomBytes(5)
                .toString('hex')
                .toUpperCase();

        // Guardar el pago simulado
        await conexion.execute(
            `INSERT INTO pagos
                (pedido_id, monto, metodo, estado,
                 referencia_demo, fecha_pago)
             VALUES (?, ?, ?, 'aprobado', ?, NOW())`,
            [
                pedido.id,
                monto,
                metodo,
                referencia
            ]
        );

        await conexion.commit();

        res.status(201).json({
            mensaje: 'Pago simulado registrado correctamente.',
            folio,
            monto,
            metodo,
            estado: 'aprobado',
            referencia,
            simulacion: true
        });

    } catch (error) {
        if (conexion) await conexion.rollback();

        console.error('Error al registrar pago:', error.message);

        res.status(500).json({
            error: 'No se pudo registrar el pago simulado.'
        });

    } finally {
        if (conexion) conexion.release();
    }
});


// Consultar el pago simulado de un pedido
app.post('/api/pedidos/consultar-pago', async (req, res) => {

    const folio = String(req.body?.folio || '')
        .trim()
        .toUpperCase();

    const telefono = String(req.body?.telefono || '')
        .replace(/\s/g, '');

    if (
        !/^PA-[A-Z0-9]{1,16}$/.test(folio) ||
        !/^\d{10}$/.test(telefono)
    ) {
        return res.status(400).json({
            error: 'Folio o teléfono inválido.'
        });
    }

    try {

        const [filas] = await pool.execute(
            `SELECT
                p.folio,
                pg.monto,
                pg.metodo,
                pg.estado AS estado_pago,
                pg.referencia_demo
             FROM pedidos p
             INNER JOIN clientes c
                ON p.cliente_id = c.id
             LEFT JOIN pagos pg
                ON pg.pedido_id = p.id
             WHERE p.folio = ?
               AND c.telefono = ?
             LIMIT 1`,
            [folio, telefono]
        );

        if (filas.length === 0) {
            return res.status(404).json({
                error: 'Pedido no encontrado.'
            });
        }

        const pago = filas[0];

        res.set('Cache-Control', 'no-store');

        res.json({
            folio: pago.folio,
            pagado: pago.estado_pago === 'aprobado',
            monto: pago.monto === null
                ? null
                : Number(pago.monto),
            metodo: pago.metodo,
            estado: pago.estado_pago,
            referencia: pago.referencia_demo
        });

    } catch (error) {

        console.error('Error al consultar pago:', error.message);

        res.status(500).json({
            error: 'No se pudo consultar el pago.'
        });
    }
});


// Verificar la conexión antes de iniciar el servidor
async function iniciarServidor() {
    try {
        await pool.query('SELECT 1');

        console.log('Conexión con MySQL exitosa.');

        app.listen(PORT, '127.0.0.1', () => {
            console.log(`Servidor funcionando en http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Error de conexión a MySQL:', error.message);
        process.exit(1);
    }
}

iniciarServidor();
