
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('./db');

const router = express.Router();

// Iniciar sesión usando MySQL
router.post('/login', async (req, res) => {
    try {
        const { correo, contrasena } = req.body;

        if (typeof correo !== 'string' ||
            typeof contrasena !== 'string' ||
            !correo.trim() || !contrasena) {
            return res.status(400).json({
                error: 'Ingresa correo y contraseña.'
            });
        }

        const [usuarios] = await pool.execute(
            `SELECT id, correo, password_hash, rol
             FROM usuarios
             WHERE correo = ? AND activo = 1
             LIMIT 1`,
            [correo.trim().toLowerCase()]
        );

        if (usuarios.length === 0) {
            return res.status(401).json({
                error: 'Credenciales incorrectas.'
            });
        }

        const usuario = usuarios[0];

        const correcta = await bcrypt.compare(
            contrasena,
            usuario.password_hash
        );

        if (!correcta) {
            return res.status(401).json({
                error: 'Credenciales incorrectas.'
            });
        }

        req.session.regenerate(error => {
            if (error) {
                return res.status(500).json({
                    error: 'No se pudo iniciar la sesión.'
                });
            }

            req.session.usuario = {
                id: usuario.id,
                correo: usuario.correo,
                rol: usuario.rol
            };

            res.json({
                mensaje: 'Inicio de sesión correcto.',
                usuario: req.session.usuario
            });
        });

    } catch (error) {
        console.error('Error de inicio de sesión:', error.message);
        res.status(500).json({
            error: 'Error del servidor.'
        });
    }
});

// Consultar la sesión actual
router.get('/sesion', (req, res) => {
    res.json({
        autenticado: Boolean(req.session.usuario),
        usuario: req.session.usuario || null
    });
});

// Cerrar sesión
router.post('/logout', (req, res) => {
    req.session.destroy(error => {
        if (error) {
            return res.status(500).json({
                error: 'No se pudo cerrar sesión.'
            });
        }

        res.clearCookie('connect.sid');
        res.json({ mensaje: 'Sesión cerrada.' });
    });
});

module.exports = router;
