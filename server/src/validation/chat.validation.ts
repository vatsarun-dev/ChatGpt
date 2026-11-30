import { body, param } from "express-validator";
import validRequest from "../utils/validationRequest.ts";
export const chatValidation = [
  body("message")
    .isString()
    .withMessage("Message must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Message is required"),
  body("conversationId")
    .optional()
    .isString()
    .withMessage("Conversation must be a string")
    .bail()
    .isMongoId()
    .withMessage("Conversation must be a valid MongoDB ID"),
  validRequest,
];

export const conversationIdValidation = [
  param("conversationId")
    .isMongoId()
    .withMessage("Conversation must be a valid MongoDB ID"),
  validRequest,
];
