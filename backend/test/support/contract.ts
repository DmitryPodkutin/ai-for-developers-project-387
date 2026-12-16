import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { addSchema, validate } from "@hyperjump/json-schema";
import "@hyperjump/json-schema/openapi-3-0";

/**
 * Проверки соответствия ответов сервера контракту.
 *
 * Контракт (contract/openapi/openapi.yaml) — единый источник правды:
 * тесты сверяют реальные ответы бекенда с его OpenAPI-схемами.
 * Новый эндпоинт попадает в проверки автоматически после
 * `mise run contract:generate` — достаточно вызвать
 * `assertResponseMatchesContract` в его тесте.
 */

const OPENAPI_30_DIALECT = "https://spec.openapis.org/oas/3.0/dialect";
const SCHEMA_URN_PREFIX = "urn:contract:schemas:";
const RESPONSE_URN_PREFIX = "urn:contract:responses:";

export interface ContractResponse {
  method: "get" | "post" | "put" | "delete";
  path: string;
  status: number;
  body?: unknown;
}

export interface ContractViolation {
  message: string;
}

const openapiDocument = loadOpenApiDocument();

function loadOpenApiDocument(): Record<string, unknown> {
  const filePath = join(dirname(fileURLToPath(import.meta.url)), "../../../contract/openapi/openapi.yaml");
  return YAML.parse(readFileSync(filePath, "utf8")) as Record<string, unknown>;
}

/**
 * Переписывает внутренние $ref контракта (#/components/schemas/X)
 * на самостоятельные URI, чтобы hyperjump валидировал схему ответа
 * без регистрации всего OpenAPI-документа как одной схемы.
 */
function remapRefs(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(remapRefs);
  }
  if (typeof node === "object" && node !== null) {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (key === "$ref" && typeof value === "string" && value.startsWith("#/components/schemas/")) {
        result[key] = SCHEMA_URN_PREFIX + value.slice("#/components/schemas/".length);
      } else {
        result[key] = remapRefs(value);
      }
    }
    return result;
  }
  return node;
}

const schemas = openapiDocument.components?.schemas as Record<string, unknown> | undefined;
if (schemas === undefined) {
  throw new Error("В контракте нет components.schemas — сначала запустите mise run contract:generate");
}
for (const [name, schema] of Object.entries(schemas)) {
  addSchema(remapRefs(schema), `${SCHEMA_URN_PREFIX}${name}`, OPENAPI_30_DIALECT);
}

async function validateWithSchema(schema: unknown, uri: string, body: unknown): Promise<ContractViolation[]> {
  addSchema(remapRefs(schema), uri, OPENAPI_30_DIALECT);
  const result = await validate(uri, body, "BASIC");
  if (result.valid) {
    return [];
  }
  return (result.errors ?? []).map((error) => ({
    message: `${error.instanceLocation} не соответствует схеме (${error.absoluteKeywordLocation})`,
  }));
}

/**
 * Валидирует тело ошибки API против схемы ApiError из контракта.
 * Контракт пока не объявляет коды 400/404 для операций с типами встреч,
 * поэтому статус здесь не сверяется — только форма ответа.
 */
export async function validateApiErrorBody(body: unknown): Promise<ContractViolation[]> {
  return validateWithSchema(schemas.ApiError, `${SCHEMA_URN_PREFIX}ApiError`, body);
}

/**
 * Сверяет ответ сервера с контрактом: статус должен быть объявлен
 * в операции, а тело — соответствовать OpenAPI-схеме этого статуса.
 * Для ответов без тела (204) достаточно объявленного статуса.
 */
export async function validateResponseAgainstContract(response: ContractResponse): Promise<ContractViolation[]> {
  const paths = openapiDocument.paths as Record<string, Record<string, unknown>> | undefined;
  const operation = paths?.[response.path]?.[response.method] as Record<string, unknown> | undefined;
  if (operation === undefined) {
    return [
      {
        message: `Контракт не объявляет ${response.method.toUpperCase()} ${response.path} — обновите контракт (mise run contract:generate)`,
      },
    ];
  }

  const responses = operation.responses as Record<string, unknown> | undefined;
  const declaredStatuses = Object.keys(responses ?? {});
  const responseSpec = responses?.[String(response.status)] as Record<string, unknown> | undefined;
  if (responseSpec === undefined) {
    return [
      {
        message: `Статус ${response.status} не объявлен в контракте для ${response.method.toUpperCase()} ${response.path} (объявлены: ${declaredStatuses.join(", ")})`,
      },
    ];
  }

  const content = (responseSpec.content as Record<string, Record<string, unknown>> | undefined)?.["application/json"];
  const schema = content?.schema;
  if (schema === undefined) {
    if (response.body !== undefined && response.body !== null && response.body !== "") {
      return [{ message: `Статус ${response.status} объявлен без тела, но сервер вернул тело` }];
    }
    return [];
  }

  const responseUri = `${RESPONSE_URN_PREFIX}${response.method}:${sanitizeUriPath(response.path)}:${response.status}`;
  return validateWithSchema(schema, responseUri, response.body);
}

function sanitizeUriPath(path: string): string {
  return path.replaceAll(/[^A-Za-z0-9-]/g, "-");
}

/**
 * Строгая проверка для тестов: падает с понятным сообщением,
 * если ответ нарушает контракт.
 */
export async function assertResponseMatchesContract(response: ContractResponse): Promise<void> {
  const violations = await validateResponseAgainstContract(response);
  if (violations.length > 0) {
    const details = violations.map((violation) => violation.message).join("; ");
    throw new Error(
      `Ответ ${response.method.toUpperCase()} ${response.path} (${response.status}) нарушает контракт: ${details}`,
    );
  }
}

/**
 * Строгая проверка тела ошибки API против схемы ApiError.
 */
export async function assertApiErrorBody(body: unknown): Promise<void> {
  const violations = await validateApiErrorBody(body);
  if (violations.length > 0) {
    const details = violations.map((violation) => violation.message).join("; ");
    throw new Error(`Тело ошибки не соответствует схеме ApiError контракта: ${details}`);
  }
}
