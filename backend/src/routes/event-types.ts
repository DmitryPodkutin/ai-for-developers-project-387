import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";

export interface EventType {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
}

export interface EventTypeInput {
  title: string;
  description: string;
  durationMinutes: number;
}

const SEED_EVENT_TYPES: EventType[] = [
  {
    id: "intro-call",
    title: "Знакомство",
    description: "Короткий звонок, чтобы познакомиться и понять, чем можем быть полезны друг другу.",
    durationMinutes: 15,
  },
  {
    id: "consultation",
    title: "Консультация",
    description: "Разбор вашей задачи и рекомендации по следующим шагам.",
    durationMinutes: 30,
  },
  {
    id: "deep-dive",
    title: "Глубокое погружение",
    description: "Подробное обсуждение проекта с подготовкой заранее.",
    durationMinutes: 60,
  },
];

/**
 * Хранилище типов встреч в памяти процесса.
 * Каждый инстанс приложения получает копию seed-данных,
 * чтобы тесты не зависели от порядка выполнения.
 */
export function createEventTypeStore() {
  const eventTypes = structuredClone(SEED_EVENT_TYPES);

  return {
    list(): EventType[] {
      return eventTypes;
    },
    create(input: EventTypeInput): EventType {
      const eventType: EventType = { id: randomUUID(), ...input };
      eventTypes.push(eventType);
      return eventType;
    },
    find(id: string): EventType | undefined {
      return eventTypes.find((eventType) => eventType.id === id);
    },
    update(id: string, input: EventTypeInput): EventType | undefined {
      const eventType = this.find(id);
      if (eventType === undefined) {
        return undefined;
      }
      eventType.title = input.title;
      eventType.description = input.description;
      eventType.durationMinutes = input.durationMinutes;
      return eventType;
    },
    delete(id: string): boolean {
      const index = eventTypes.findIndex((eventType) => eventType.id === id);
      if (index === -1) {
        return false;
      }
      eventTypes.splice(index, 1);
      return true;
    },
  };
}

export type EventTypeStore = ReturnType<typeof createEventTypeStore>;

/**
 * Валидация данных Типа встречи по контракту.
 * Возвращает список понятных сообщений об ошибках.
 */
function validateEventTypeInput(input: unknown): string[] {
  const errors: string[] = [];

  if (typeof input !== "object" || input === null) {
    return ["Тело запроса должно быть объектом"];
  }

  const body = input as Record<string, unknown>;

  if (typeof body.title !== "string" || body.title.trim().length === 0) {
    errors.push("Название типа встречи обязательно и не должно быть пустым");
  }

  if (typeof body.description !== "string") {
    errors.push("Описание типа встречи обязательно");
  }

  if (
    typeof body.durationMinutes !== "number" ||
    !Number.isInteger(body.durationMinutes) ||
    body.durationMinutes < 1
  ) {
    errors.push("Длительность должна быть целым числом минут не меньше 1");
  }

  return errors;
}

function parseEventTypeInput(body: unknown): EventTypeInput | string[] {
  const errors = validateEventTypeInput(body);
  if (errors.length > 0) {
    return errors;
  }
  const input = body as Record<string, unknown>;
  return {
    title: String(input.title),
    description: String(input.description),
    durationMinutes: Number(input.durationMinutes),
  };
}

export function registerEventTypesRoutes(app: FastifyInstance, store = createEventTypeStore()) {
  app.get("/api/event-types", async () => {
    return store.list();
  });

  app.post("/api/event-types", async (request, reply) => {
    const parsed = parseEventTypeInput(request.body);
    if (Array.isArray(parsed)) {
      return reply.status(400).send({ message: parsed.join("; ") });
    }
    const eventType = store.create(parsed);
    return reply.status(201).send(eventType);
  });

  app.put("/api/event-types/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = parseEventTypeInput(request.body);
    if (Array.isArray(parsed)) {
      return reply.status(400).send({ message: parsed.join("; ") });
    }
    const eventType = store.update(id, parsed);
    if (eventType === undefined) {
      return reply.status(404).send({ message: `Тип встречи ${id} не найден` });
    }
    return eventType;
  });

  app.delete("/api/event-types/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const deleted = store.delete(id);
    if (!deleted) {
      return reply.status(404).send({ message: `Тип встречи ${id} не найден` });
    }
    return reply.status(204).send();
  });
}
