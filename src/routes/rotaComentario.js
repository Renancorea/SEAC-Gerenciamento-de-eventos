import { Router } from "express";
import { ListarComentarios, CriarComentario } from "../controllers/controladorComentario.js";

const router = Router();

router.get("/evento/:eventoId", ListarComentarios);
router.post("/", CriarComentario);

export default router;
