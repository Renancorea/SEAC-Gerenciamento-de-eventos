import { Router } from "express";
import { Cadastrar, ListarUsuarios, RemoverUsuario } from "../controllers/controladorUsario.js";

const router = Router();

router.get("/", ListarUsuarios);
router.post("/cadastrar", Cadastrar);
router.delete("/:id", RemoverUsuario);

export default router;