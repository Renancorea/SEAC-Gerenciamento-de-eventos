import { Router } from "express";
import {
    CadastrarEvento,
    ListarEventos,
    ListarMeusEventos,
    ListarDetalhesEventos,
    EditarEvento,
    DeletarEvento,
    PesquisarEventos,
    FiltrarEventos,
    UploadImagemEvento,
    DeletarImagemEvento,
    ListarImagensEvento,
    ServirImagemEvento
} from "../controllers/controladorEvento.js";

const router = Router();

router.post("/cadastrar", CadastrarEvento);
router.get("/meus", ListarMeusEventos);
router.get("/pesquisar", PesquisarEventos);
router.get("/filtrar", FiltrarEventos);
router.get("/detalhes/:id", ListarDetalhesEventos);
router.get("/imagens/:imagemId/arquivo", ServirImagemEvento);
router.put("/editar/:id", EditarEvento);
router.delete("/deletar/:id", DeletarEvento);
router.post("/:id/imagem", UploadImagemEvento);
router.delete("/:id/imagem", DeletarImagemEvento);
router.get("/:id/imagens", ListarImagensEvento);
router.get("/:id", ListarDetalhesEventos);
router.get("/", ListarEventos);

export default router;