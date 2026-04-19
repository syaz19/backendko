const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

// 🔥 IMPORTANT: Render uses process.env.PORT
const PORT = process.env.PORT || 3000;

// ================= MYSQL =================
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME
});

// ================= RFID STORAGE =================
let latestRFID = "";

// ================= SCAN RFID =================
app.post("/scan", (req, res) => {
    latestRFID = req.body.rfid;
    console.log("SCANNED UID:", latestRFID);
    res.json({ status: "ok" });
});

// ================= GET RFID =================
app.get("/rfid", (req, res) => {
    res.json({ rfid: latestRFID });
});

// ================= REGISTER =================
app.post("/register", (req, res) => {
    const { name, purpose, destination, duration, rfid } = req.body;

    if (!rfid) return res.status(400).send("No RFID");

    db.query(
        "INSERT INTO visitors (name, purpose, destination, time_in, expected_duration, rfid_tag, status) VALUES (?, ?, ?, NOW(), ?, ?, 'ACTIVE')",
        [name, purpose, destination, duration, rfid],
        (err) => {
            if (err) return res.status(500).send(err);
            latestRFID = "";
            res.send("Registered");
        }
    );
});

// ================= TRACK =================
app.post("/track", (req, res) => {
    const { rfid, location } = req.body;

    db.query(
        "INSERT INTO logs (rfid_tag, location, timestamp) VALUES (?, ?, NOW())",
        [rfid, location]
    );

    res.send("Tracked");
});

// ================= DASHBOARD =================
app.get("/dashboard", (req, res) => {
    db.query(`
        SELECT v.name, v.rfid_tag,
        IFNULL(MAX(l.location),'ENTRANCE') AS location,
        MAX(l.timestamp) AS time
        FROM visitors v
        LEFT JOIN logs l ON v.rfid_tag = l.rfid_tag
        WHERE v.status='ACTIVE'
        GROUP BY v.id
    `, (err, result) => {
        if (err) return res.status(500).send(err);
        res.json(result);
    });
});

// ================= HISTORY =================
app.get("/history", (req, res) => {
    db.query("SELECT * FROM visitors WHERE status='DONE'", (err, result) => {
        res.json(result);
    });
});

// ================= DEACTIVATE =================
app.post("/deactivate", (req, res) => {
    db.query(
        "UPDATE visitors SET status='DONE' WHERE rfid_tag=?",
        [req.body.rfid],
        () => res.send("Done")
    );
});

app.listen(PORT, () => {
    console.log("Server running on port", PORT);
});