-- MySQL dump 10.13  Distrib 8.0.46, for Linux (x86_64)
--
-- Host: localhost    Database: seac
-- ------------------------------------------------------
-- Server version	8.0.46-0ubuntu0.24.04.4

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `seac`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `seac` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `seac`;

--
-- Table structure for table `Acao`
--

DROP TABLE IF EXISTS `Acao`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Acao` (
  `acaoId` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(100) NOT NULL,
  `eventoId` int NOT NULL,
  PRIMARY KEY (`acaoId`),
  KEY `fk_acao_evento` (`eventoId`),
  CONSTRAINT `fk_acao_evento` FOREIGN KEY (`eventoId`) REFERENCES `Evento` (`eventoId`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Acao`
--

LOCK TABLES `Acao` WRITE;
/*!40000 ALTER TABLE `Acao` DISABLE KEYS */;
/*!40000 ALTER TABLE `Acao` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Certificado`
--

DROP TABLE IF EXISTS `Certificado`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Certificado` (
  `certificadoId` int NOT NULL AUTO_INCREMENT,
  `cargaHoraria` decimal(4,2) DEFAULT NULL,
  `arquivo` varchar(255) DEFAULT NULL,
  `dataEmissao` datetime DEFAULT CURRENT_TIMESTAMP,
  `usuarioId` int NOT NULL,
  `eventoId` int NOT NULL,
  PRIMARY KEY (`certificadoId`),
  UNIQUE KEY `certificado_usuario_evento` (`usuarioId`,`eventoId`),
  KEY `certificado_evento` (`eventoId`),
  CONSTRAINT `certificado_evento` FOREIGN KEY (`eventoId`) REFERENCES `Evento` (`eventoId`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `certificado_usuario` FOREIGN KEY (`usuarioId`) REFERENCES `Usuario` (`usuarioId`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Certificado`
--

LOCK TABLES `Certificado` WRITE;
/*!40000 ALTER TABLE `Certificado` DISABLE KEYS */;
/*!40000 ALTER TABLE `Certificado` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Evento`
--

DROP TABLE IF EXISTS `Evento`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Evento` (
  `eventoId` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(100) NOT NULL,
  `local` varchar(100) NOT NULL,
  `data` date NOT NULL,
  `horario` time NOT NULL,
  `descricao` text,
  `tipo` varchar(45) DEFAULT NULL,
  `categoria` varchar(45) DEFAULT NULL,
  `assentos` int DEFAULT NULL,
  `cargaHoraria` decimal(4,2) DEFAULT NULL,
  `idOrganizador` int NOT NULL,
  PRIMARY KEY (`eventoId`),
  KEY `fk_evento_usuario` (`idOrganizador`),
  CONSTRAINT `fk_evento_usuario` FOREIGN KEY (`idOrganizador`) REFERENCES `Usuario` (`usuarioId`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Evento`
--

LOCK TABLES `Evento` WRITE;
/*!40000 ALTER TABLE `Evento` DISABLE KEYS */;
/*!40000 ALTER TABLE `Evento` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `EventoImagem`
--

DROP TABLE IF EXISTS `EventoImagem`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `EventoImagem` (
  `imagemId` int NOT NULL AUTO_INCREMENT,
  `nomeImagem` varchar(255) DEFAULT NULL,
  `caminho` varchar(500) DEFAULT NULL,
  `dataEnvio` datetime DEFAULT CURRENT_TIMESTAMP,
  `eventoId` int NOT NULL,
  PRIMARY KEY (`imagemId`),
  KEY `evento_imagem_evento` (`eventoId`),
  CONSTRAINT `evento_imagem_evento` FOREIGN KEY (`eventoId`) REFERENCES `Evento` (`eventoId`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `EventoImagem`
--

LOCK TABLES `EventoImagem` WRITE;
/*!40000 ALTER TABLE `EventoImagem` DISABLE KEYS */;
/*!40000 ALTER TABLE `EventoImagem` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Inscricao`
--

DROP TABLE IF EXISTS `Inscricao`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Inscricao` (
  `inscricaoId` int NOT NULL AUTO_INCREMENT,
  `presente` tinyint(1) DEFAULT '0',
  `dataInscricao` datetime DEFAULT CURRENT_TIMESTAMP,
  `usuarioId` int NOT NULL,
  `eventoId` int NOT NULL,
  PRIMARY KEY (`inscricaoId`),
  UNIQUE KEY `inscricao_usuario_evento` (`usuarioId`,`eventoId`),
  KEY `inscricao_evento` (`eventoId`),
  CONSTRAINT `inscricao_evento` FOREIGN KEY (`eventoId`) REFERENCES `Evento` (`eventoId`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `inscricao_usuario` FOREIGN KEY (`usuarioId`) REFERENCES `Usuario` (`usuarioId`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Inscricao`
--

LOCK TABLES `Inscricao` WRITE;
/*!40000 ALTER TABLE `Inscricao` DISABLE KEYS */;
/*!40000 ALTER TABLE `Inscricao` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Usuario`
--

DROP TABLE IF EXISTS `Usuario`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Usuario` (
  `usuarioId` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `matricula` int DEFAULT NULL,
  `tipo` tinyint DEFAULT NULL,
  `siape` int DEFAULT NULL,
  `senha` varchar(255) DEFAULT NULL,
  `adm` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`usuarioId`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `matricula` (`matricula`),
  UNIQUE KEY `siape` (`siape`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Usuario`
--

LOCK TABLES `Usuario` WRITE;
/*!40000 ALTER TABLE `Usuario` DISABLE KEYS */;
INSERT INTO `Usuario` VALUES (1,'renan','email@example.com',2024001,0,1234,'$2b$10$MJrpKc/y5FK6I3cwTbKH1.dgp/o8/oXLtwLyWTv5hivLiLa1Oknxa',0),(2,'Joao','email2@gmail.com',2024002,0,838498,'$2b$10$RScDXTQxkOep3vpJU6t8DOA1HGn6hHRGyLmpx2fHJWpn3T.7J./y.',0),(3,'maria','maria@hotmail.com',2024003,1,NULL,'$2b$10$4NNQK38G9M3JH8pCXMcn.u43H/fAxuPB3GDf2yREa1OZ6GJBdgS0C',0),(4,'maria2','maria2@hotmail.com',NULL,0,898723,'$2b$10$2ceuNvhR3iW.VzUsEdqNpOtnITTEOYUjKIONUEbVzxLUY9GKjhM8O',1),(5,'aluno','aluno@hotmail.com',2020001,1,NULL,'$2b$10$CCz8Xjh9.uRo9ih2ubBv0e.8w33kC.5SAraqxk8cNgLYOyc83KFKm',0),(6,'roumeu','roumeu@sansung.com',2020002,1,NULL,'$2b$10$5mLk5Y9Boft2Hkr4TNah/.Pej9rdBRQXGBWbkI2QMKncRW9wPHtOq',0),(7,'roumeu','roumeu12@sansung.com',2020003,1,NULL,'$2b$10$UzI4gfnKNfYLbeGEIjrReOYJ3nCGk8D5dTuvnofaOEqLudVX8d7DC',0);
/*!40000 ALTER TABLE `Usuario` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'seac'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-07 21:05:39
