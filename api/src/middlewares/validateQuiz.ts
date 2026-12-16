import express from "express";
import { validate } from "class-validator";
import { Quiz } from "../entities/Quiz";

export async function validateQuiz(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const quiz = new Quiz();
  Object.assign(quiz, req.body);

  const errors = await validate(quiz);
  if (errors.length > 0) {
    return res.status(400).json({
      message: "validation failed",
      errors: errors.map((error) => ({
        field: error.property,
        constraints: error.constraints,
      })),
    });
  }
  next();
}
