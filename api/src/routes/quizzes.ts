import express from "express";
import { createQuiz } from "../controllers/quizzes";
import { checkUser } from "../middlewares/checkUser";
import { validateQuiz } from "../middlewares/validateQuiz";

export const quizzesRouter = express.Router();

quizzesRouter.post("/", validateQuiz, checkUser, createQuiz); // create quiz
