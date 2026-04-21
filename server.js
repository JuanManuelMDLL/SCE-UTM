const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const connection = require('./db');
const app = express();
const path = require('path');

app.use(cors());
app.use(express.json());

// Sirve las páginas web
app.use(express.static(path.join(__dirname, 'frontend')));

const SECRET = 'secreto_utm_2026';

const auth = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Token requerido' });
    jwt.verify(token, SECRET, (err, dec) => {
        if (err) return res.status(401).json({ error: 'Sesión inválida' });
        req.user = dec;
        next();
    });
};

app.post('/api/login/personal', (req, res) => {
    //Desestructuaración
    const { identificador, password } = req.body;
    connection.query('SELECT * FROM usuarios WHERE identificador=? AND password=?', [identificador, password], (err, rows) => {
        if (err || rows.length === 0) return res.status(401).json({ error: 'Usuario o clave incorrectos' });
        const u = rows[0];
        const token = jwt.sign({ id: u.id, rol: u.rol, nombre: u.nombre }, SECRET, { expiresIn: '4h' });
        res.json({ token, usuario: u.nombre, rol: u.rol });
    });
});

app.post('/api/login/alumno', async (req, res) => {
    const { matricula, password } = req.body;
    try {
        const url = 'https://raw.githubusercontent.com/KenaiRodriguez/api-sce-utm/main/alumnos.json';
        const response = await fetch(url);
        if (!response.ok) return res.status(500).json({ error: 'Fallo al conectar con GitHub' });

        const textoGitHub = await response.text();
        let alumnos;
        try { alumnos = JSON.parse(textoGitHub); } 
        catch (jsonErr) { return res.status(500).json({ error: 'Error de sintaxis en GitHub' }); }

        const alu = alumnos.find(a => a.matricula === matricula && a.password === password);
        if (!alu) return res.status(401).json({ error: 'Matrícula o clave incorrecta' });
        
        const token = jwt.sign({ 
            id: alu.matricula, rol: 'alumno', nombre: alu.nombre, 
            carrera: alu.carrera, grado: alu.grado, grupo: alu.grupo, periodo: alu.periodo 
        }, SECRET, { expiresIn: '4h' });
        
        res.json({ token, usuario: alu.nombre, rol: 'alumno' });
    } catch (e) { res.status(500).json({ error: 'Error del servidor interno' }); }
});

app.post('/api/usuarios', auth, (req, res) => {
    if (req.user.rol !== 'admin') return res.status(403).json({ error: 'No autorizado' });
    const { identificador, password, nombre, rol } = req.body;
    connection.query('INSERT INTO usuarios (identificador, password, nombre, rol) VALUES (?,?,?,?)', 
    [identificador, password, nombre, rol], (err) => {
        if (err) return res.status(500).json({ error: 'Error al crear usuario' });
        res.json({ success: true });
    });
});

app.get('/api/personal', auth, (req, res) => {
    connection.query("SELECT id, nombre, rol FROM usuarios WHERE rol IN ('tutor', 'asesor')", (err, rows) => {
        if (err) return res.status(500).json(err);
        res.json(rows);
    });
});

// ================= CONSULTA RELACIONAL (AQUÍ ESTABA EL ERROR DE TABLAS CRUZADAS) =================
app.get('/api/estadias', auth, (req, res) => {
    const { rol, id } = req.user;
    
    let sql = `
        SELECT 
            p.*, 
            e.nombre AS empresa_nombre, e.direccion AS direccion_empresa, e.nombre_contacto AS persona_contacto, 
            e.telefono_contacto, e.correo_contacto,
            c.carta_presentacion, c.carta_aceptacion, c.cbut, c.control_visitas, c.carta_liberacion,
            r1.fecha_cita AS cita1_fecha, r1.asistencia AS cita1_asistencia, r1.avance_porcentaje AS avance1_porcentaje, r1.retroalimentacion AS retro1,
            r2.fecha_cita AS cita2_fecha, r2.asistencia AS cita2_asistencia, r2.avance_porcentaje AS avance2_porcentaje, r2.retroalimentacion AS retro2,
            r3.fecha_cita AS cita3_fecha, r3.asistencia AS cita3_asistencia, r3.avance_porcentaje AS avance3_porcentaje, r3.retroalimentacion AS retro3
        FROM propuestas_estadias p
        LEFT JOIN empresas e ON p.empresa_id = e.id
        LEFT JOIN checklist_tutor c ON p.id = c.propuesta_id
        LEFT JOIN revisiones_asesor r1 ON p.id = r1.propuesta_id AND r1.num_revision = 1
        LEFT JOIN revisiones_asesor r2 ON p.id = r2.propuesta_id AND r2.num_revision = 2
        LEFT JOIN revisiones_asesor r3 ON p.id = r3.propuesta_id AND r3.num_revision = 3
    `;

    if (rol === 'alumno') sql += ` WHERE p.alumno_matricula = '${id}'`;
    else if (rol === 'tutor') sql += ` WHERE p.tutor_id = ${id}`;
    else if (rol === 'asesor') sql += ` WHERE p.asesor_externo = ${id}`;

    connection.query(sql, (err, rows) => {
        if (err) return res.status(500).json(err);
        res.json(rows);
    });
});

// ================= GUARDAR PROPUESTA EN LAS NUEVAS TABLAS =================
app.post('/api/estadias', auth, (req, res) => {
    const { empresa_nombre, direccion_empresa, persona_contacto, telefono_contacto, correo_contacto, descripcion_propuesta } = req.body;
    
    connection.beginTransaction(err => {
        if (err) return res.status(500).json(err);

        connection.query('INSERT INTO empresas (nombre, direccion, nombre_contacto, telefono_contacto, correo_contacto) VALUES (?,?,?,?,?)', 
        [empresa_nombre, direccion_empresa, persona_contacto, telefono_contacto, correo_contacto], (err, resEmp) => {
            if (err) return connection.rollback(() => res.status(500).json(err));
            
            connection.query('INSERT INTO propuestas_estadias (alumno_matricula, alumno_nombre, especialidad, periodo, grado, grupo, descripcion, empresa_id) VALUES (?,?,?,?,?,?,?,?)', 
            [req.user.id, req.user.nombre, req.user.carrera, req.user.periodo, req.user.grado, req.user.grupo, descripcion_propuesta, resEmp.insertId], (err, resProp) => {
                if (err) return connection.rollback(() => res.status(500).json(err));

                const propId = resProp.insertId;
                connection.query('INSERT INTO checklist_tutor (propuesta_id) VALUES (?)', [propId]);
                connection.query('INSERT INTO revisiones_asesor (propuesta_id, num_revision) VALUES (?, 1), (?, 2), (?, 3)', [propId, propId, propId], (err) => {
                    if (err) return connection.rollback(() => res.status(500).json(err));
                    connection.commit(() => res.status(201).json({ success: true }));
                });
            });
        });
    });
});

app.put('/api/estadias/:id/vinc', auth, (req, res) => {
    const { estatus, tutor_id, asesor_id } = req.body; 
    let sql = 'UPDATE propuestas_estadias SET estatus = ?';
    let params = [estatus];
    if (tutor_id && asesor_id) { sql += ', tutor_id = ?, asesor_externo = ?'; params.push(tutor_id, asesor_id); }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    connection.query(sql, params, (err) => res.json({ success: !err }));
});

app.put('/api/estadias/:id/tutor', auth, (req, res) => {
    const { carta_presentacion, carta_aceptacion, cbut, control_visitas, carta_liberacion } = req.body;
    const sql = 'UPDATE checklist_tutor SET carta_presentacion=?, carta_aceptacion=?, cbut=?, control_visitas=?, carta_liberacion=? WHERE propuesta_id=?';
    connection.query(sql, [carta_presentacion, carta_aceptacion, cbut, control_visitas, carta_liberacion, req.params.id], (err) => res.json({ success: !err }));
});

// ================= GUARDAR REVISIONES ASESOR (RELACIONAL Y SEGURO) =================
app.put('/api/estadias/:id/asesor', auth, async (req, res) => {
    const data = req.body;
    const idPropuesta = parseInt(req.params.id);
    
    const fmt = (f) => {
        if (!f || f.trim() === '') return null;
        return f.slice(0, 16).replace('T', ' ') + ':00';
    };

    const updateRev = (num) => {
        return new Promise((resolve, reject) => {
            connection.query('SELECT id FROM revisiones_asesor WHERE propuesta_id=? AND num_revision=?', [idPropuesta, num], (err, rows) => {
                if (err) return reject(err);

                const avance = parseInt(data[`avance${num}_porcentaje`]) || 0;
                const fecha = fmt(data[`cita${num}_fecha`]);
                const asis = data[`cita${num}_asistencia`] || 'pendiente';
                const retro = data[`retro${num}`] || '';

                if (rows && rows.length > 0) {
                    const sql = 'UPDATE revisiones_asesor SET fecha_cita=?, asistencia=?, avance_porcentaje=?, retroalimentacion=? WHERE propuesta_id=? AND num_revision=?';
                    connection.query(sql, [fecha, asis, avance, retro, idPropuesta, num], (e) => e ? reject(e) : resolve());
                } else {
                    const sql = 'INSERT INTO revisiones_asesor (propuesta_id, num_revision, fecha_cita, asistencia, avance_porcentaje, retroalimentacion) VALUES (?, ?, ?, ?, ?, ?)';
                    connection.query(sql, [idPropuesta, num, fecha, asis, avance, retro], (e) => e ? reject(e) : resolve());
                }
            });
        });
    };

    try {
        await updateRev(1);
        await updateRev(2);
        await updateRev(3);
        res.json({ success: true });
    } catch (error) {
        console.error("====== ERROR ASESOR ======", error);
        res.status(500).json({ error: error.sqlMessage || 'Error en BD Asesor' });
    }
});

app.listen(3000, () => console.log('Servidor SCE UTM listo. Puedes abrirlo en: http://localhost:3000'));