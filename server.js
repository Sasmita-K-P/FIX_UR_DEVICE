import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Resend } from "resend";
import mongoose from "mongoose";

dotenv.config();

const app = express();

// ✅ CORS
app.use(cors());
app.use(express.json());

// ✅ MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI, {
    maxPoolSize: 10,
    minPoolSize: 2,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 10000,
  })
  .then(() => console.log("✅ MongoDB Atlas Connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ✅ Import RepairRequest Model
import RepairRequest from "./models/RepairRequest.js";

// ✅ Resend
const resend = new Resend(process.env.RESEND_API_KEY);

// ✅ Health check
app.get("/", (req, res) => {
  res.send("🚀 Backend running");
});

// ✅ SUBMIT REPAIR REQUEST (Save to DB + Send Email + Sync with CRM)
app.post("/submit-repair", async (req, res) => {
  try {
    const { name, email, phone, model, issue } = req.body;

    if (!name || !email || !phone || !model || !issue) {
      return res.status(400).json({ error: "All fields required" });
    }

    // Save to MongoDB (FixurDevice collection)
    const repairRequest = new RepairRequest({
      customerName: name,
      email,
      phone,
      deviceModel: model,
      issue,
      priority: "medium",
      status: "pending",
    });

    await repairRequest.save();
    console.log("✅ Repair request saved to database:", repairRequest._id);

    // ✅ ALSO SYNC WITH CRM BACKEND
    try {
      console.log("🔄 Attempting to sync with CRM backend at http://localhost:4000/leads...");
      
      const crmResponse = await fetch("http://localhost:4000/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name,
          email: email,
          phone: phone,
          device: model,
          issue: issue,
          status: "new",
        }),
      });

      console.log("📋 CRM Response Status:", crmResponse.status);

      if (crmResponse.ok) {
        const crmData = await crmResponse.json();
        console.log("✅ Lead also created in CRM Dashboard:", crmData._id);
      } else {
        const errorText = await crmResponse.text();
        console.error("❌ CRM sync failed with status", crmResponse.status, ":", errorText);
      }
    } catch (crmError) {
      console.error("❌ CRM sync error:", crmError.message);
    }

    // Send Email
    await resend.emails.send({
      from: "FixurDevice <onboarding@resend.dev>",
      to: "fixurdevice.in@gmail.com",
      subject: "New Repair Request",
      html: `
        <h2>New Customer Request</h2>
        <p><b>Name:</b> ${name}</p>
        <p><b>Email:</b> ${email}</p>
        <p><b>Phone:</b> ${phone}</p>
        <p><b>Device:</b> ${model}</p>
        <p><b>Issue:</b> ${issue}</p>
        <p><b>Request ID:</b> ${repairRequest._id}</p>
      `,
    });

    console.log("📧 Email sent");

    res.json({ 
      success: true, 
      message: "Repair request submitted successfully",
      requestId: repairRequest._id 
    });

  } catch (error) {
    console.error("❌ ERROR:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ GET ALL REPAIR REQUESTS
app.get("/repairs", async (req, res) => {
  try {
    const repairs = await RepairRequest.find().sort({ "timeline.createdAt": -1 });
    res.json(repairs);
  } catch (error) {
    console.error("❌ ERROR:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ GET SINGLE REPAIR REQUEST
app.get("/repairs/:id", async (req, res) => {
  try {
    const repair = await RepairRequest.findById(req.params.id);
    if (!repair) {
      return res.status(404).json({ error: "Repair request not found" });
    }
    res.json(repair);
  } catch (error) {
    console.error("❌ ERROR:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ UPDATE REPAIR REQUEST STATUS
app.put("/repairs/:id", async (req, res) => {
  try {
    const { status, priority, notes, estimatedCost, actualCost } = req.body;
    
    const updateData = {};
    if (status) updateData.status = status;
    if (priority) updateData.priority = priority;
    if (notes) updateData.notes = notes;
    if (estimatedCost !== undefined) updateData.estimatedCost = estimatedCost;
    if (actualCost !== undefined) updateData.actualCost = actualCost;

    const repair = await RepairRequest.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );

    if (!repair) {
      return res.status(404).json({ error: "Repair request not found" });
    }

    console.log("✅ Repair request updated:", repair._id);
    res.json(repair);

  } catch (error) {
    console.error("❌ ERROR:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ DELETE REPAIR REQUEST
app.delete("/repairs/:id", async (req, res) => {
  try {
    const repair = await RepairRequest.findByIdAndDelete(req.params.id);
    
    if (!repair) {
      return res.status(404).json({ error: "Repair request not found" });
    }

    console.log("✅ Repair request deleted:", req.params.id);
    res.json({ success: true, message: "Repair request deleted" });

  } catch (error) {
    console.error("❌ ERROR:", error);
    res.status(500).json({ error: error.message });
  }
});

// ✅ PORT
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});