const mysql = require('mysql2');
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'sce'
});
connection.connect((err) => {
    if (err) return console.error(err);
    console.log('Base de datos conectada');
});
module.exports = connection;