const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ⚠️ APNA SUPABASE LINK YAHAN DAAL (Wahi Transaction wala)
const connectionString = 'postgresql://postgres.wnpyhnalyfmshzdtaroa:KashifProject123naman@aws-1-ap-south-1.pooler.supabase.com:6543/postgres';

const pool = new Pool({
    connectionString: connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 500,
});

// 1. Check Student & Get History (Naya Feature)
// 1. Check Student (Agar nahi hai to CREATE kar do)
app.get('/student/:id', async (req, res) => {
    const studentId = req.params.id;
    try {
        // Step 1: Check karo student hai ya nahi
        const studentRes = await pool.query("SELECT status, remedial_task FROM students WHERE id = $1", [studentId]);
        
        // Step 2: History nikalo
        const historyRes = await pool.query("SELECT * FROM daily_logs WHERE student_id = $1 ORDER BY created_at DESC LIMIT 5", [studentId]);

        if (studentRes.rows.length > 0) {
            // AGAR STUDENT MIL GAYA
            res.json({
                status: studentRes.rows[0].status,
                remedial_task: studentRes.rows[0].remedial_task,
                history: historyRes.rows
            });
        } else {
            // ⚠️ AGAR STUDENT NAHI MILA -> TO NAYA BANA DO (AUTO-CREATE)
            console.log(`Creating new user: ${studentId}`);
            
            await pool.query("INSERT INTO students (id, name, status) VALUES ($1, 'New User', 'On Track')", [studentId]);
            
            // Ab return karo ki sab badhiya hai
            res.json({ status: "On Track", history: [] });
        }
    } catch (err) { 
        console.error(err);
        res.status(500).json({ error: "DB Error" }); 
    }
});

// 2. Logic Gate (Check-in)
app.post('/daily-checkin', async (req, res) => {
    const { student_id, quiz_score, focus_minutes } = req.body;
    try {
        await pool.query('INSERT INTO daily_logs (student_id, quiz_score, focus_minutes) VALUES ($1, $2, $3)', 
        [student_id, quiz_score, focus_minutes]);

        if (quiz_score > 7 && focus_minutes > 60) {
            await pool.query("UPDATE students SET status = 'On Track' WHERE id = $1", [student_id]);
            res.json({ status: "On Track" });
        } else {
            await pool.query("UPDATE students SET status = 'Needs Intervention' WHERE id = $1", [student_id]);
            res.json({ status: "Needs Intervention" });
        }
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 3. Unlock
app.post('/mark-complete', async (req, res) => {
    const { student_id } = req.body;
    await pool.query("UPDATE students SET status = 'On Track', remedial_task = NULL WHERE id = $1", [student_id]);
    res.json({ status: "On Track" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Pro Server running on ${PORT}`));