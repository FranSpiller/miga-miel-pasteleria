
const express = require('express');
const pool = require('./db');
const path = require('path');
const session = require('express-session');
const authRoutes = require('./auth');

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
                activo
            FROM productos
            WHERE activo = 1 AND eliminado = 0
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
