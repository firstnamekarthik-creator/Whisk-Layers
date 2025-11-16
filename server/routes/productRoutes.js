// server/routes/productRoutes.js
import express from "express";
import { listProducts, getProduct, productsByBakery, createProduct, updateProduct, deleteProduct } from "../controllers/productController.js";
import { auth as protect, isAdmin } from "../middleware/authMiddleware.js";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();

const router = express.Router();

// Optional auth middleware: tries to extract user info but doesn't fail if no token
const optionalAuth = (req, res, next) => {
  const header = req.header("Authorization") || req.header("x-auth-token");
  if (header) {
    try {
      const token = header.startsWith("Bearer ") ? header.replace("Bearer ", "") : header;
      const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret123");
      req.user = {
        id: decoded.id || decoded._id || decoded.userId,
        _id: decoded.id || decoded._id || decoded.userId,
        role: decoded.role || decoded.userRole || 'user'
      };
    } catch (err) {
      // Silently continue - not authenticated, req.user will be undefined
    }
  }
  next();
};

router.get("/", optionalAuth, listProducts);
router.get("/bakery/:bakeryId", productsByBakery);
router.get("/:id", getProduct);

// Admin CRUD
router.post("/", protect, isAdmin, createProduct);
router.put("/:id", protect, isAdmin, updateProduct);
router.delete("/:id", protect, isAdmin, deleteProduct);

export default router;
