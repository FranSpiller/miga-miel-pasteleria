
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const pool = require('./db');

async function crearAdministrador() {
    const correo = 'admin@migamiel.demo';

    try {
        const [existentes] = await pool.execute(
            'SELECT id FROM usuarios WHERE correo = ?',
            [correo]
        );

        if (existentes.length > 0) {
            console.log('La cuenta ya existe.');
            return;
        }

        const contrasena = crypto.randomBytes(18)
            .toString('base64url');

        const hash = await bcrypt.hash(contrasena, 12);

        await pool.execute(
            `INSERT INTO usuarios
             (correo, password_hash, rol, activo)
             VALUES (?, ?, 'administrador', 1)`,
            [correo, hash]
        );

        console.log('Administrador registrado correctamente.');
        console.log('Correo:', correo);
        console.log('Contraseña provisional:', contrasena);
        console.log('Guarda esta contraseña en un lugar seguro.');

    } catch (error) {
        console.error('Error:', error.message);
    } finally {
        await pool.end();
    }
}

crearAdministrador();
