import "@typespec/http";
import "@typespec/rest";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.Rest;

/**
 * Контракт API «Календаря звонков».
 *
 * Термины — из GLOSSARY.md проекта:
 * Владелец, Гость, Тип встречи, Слот, Бронирование, Встреча.
 */
@service(#{
  title: "Календарь звонков",
})
@route("/api")
@server("http://localhost:3000", "Локальный dev-сервер")
namespace CallCalendar;

/**
 * Тип встречи — шаблон звонка, который задаёт Владелец:
 * название, описание и длительность в минутах.
 */
model EventType {
  /**
   * Идентификатор типа встречи.
   */
  @visibility(Lifecycle.Read)
  id: string;

  /**
   * Название типа встречи.
   */
  title: string;

  /**
   * Описание типа встречи.
   */
  description: string;

  /**
   * Длительность встречи этого типа в минутах.
   */
  durationMinutes: int32;
}

/**
 * Данные для создания Типа встречи.
 */
model EventTypeCreate {
  /**
   * Название типа встречи. Обязательное, непустое.
   */
  @minLength(1)
  title: string;

  /**
   * Описание типа встречи.
   */
  description: string;

  /**
   * Длительность встречи этого типа в минутах. Целое, не меньше минуты.
   */
  @minValue(1)
  durationMinutes: int32;
}

/**
 * Данные для изменения Типа встречи.
 */
model EventTypeUpdate extends EventTypeCreate {}

/**
 * Слот — свободный интервал времени, доступный для Бронирования.
 * Даты в ISO 8601 с таймзоной Europe/Moscow.
 */
model Slot {
  /**
   * Начало слота, ISO 8601 с таймзоной.
   */
  start: string;

  /**
   * Конец слота, ISO 8601 с таймзоной.
   */
  end: string;
}

/**
 * Данные для создания Бронирования: Гость занимает Слот
 * под Тип встречи, представясь именем и email.
 */
model BookingCreate {
  /**
   * Имя Гостя. Обязательное, непустое.
   */
  @minLength(1)
  guestName: string;

  /**
   * Email Гостя для связи. Обязательное.
   */
  @pattern("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
  guestEmail: string;

  /**
   * Начало Слота, ISO 8601 с таймзоной.
   */
  start: string;

  /**
   * Конец Слота, ISO 8601 с таймзоной.
   */
  end: string;
}

/**
 * Встреча — результат Бронирования: забронированный интервал
 * времени под Тип встречи, на который записался Гость.
 */
model Meeting {
  /**
   * Идентификатор встречи.
   */
  id: string;

  /**
   * Тип встречи, под который забронирован Слот.
   */
  eventTypeId: string;

  /**
   * Имя Гостя, создавшего Бронирование.
   */
  guestName: string;

  /**
   * Email Гостя.
   */
  guestEmail: string;

  /**
   * Начало Встречи, ISO 8601 с таймзоной.
   */
  start: string;

  /**
   * Конец Встречи, ISO 8601 с таймзоной.
   */
  end: string;
}

/**
 * Предстоящая Встреча в списке Владельца: Встреча с информацией
 * о Типе встречи, под который она забронирована.
 */
model UpcomingMeeting extends Meeting {
  /**
   * Название Типа встречи.
   */
  eventTypeTitle: string;

  /**
   * Длительность Типа встречи в минутах.
   */
  eventTypeDurationMinutes: int32;
}

/**
 * Понятная ошибка API: что не так и почему.
 */
model ApiError {
  /**
   * Сообщение об ошибке для человека.
   */
  message: string;
}

/**
 * Состояние здоровья сервиса.
 */
model HealthStatus {
  /**
   * Сервис жив и отвечает.
   */
  status: string;
}

interface Health {
  /**
   * Проверка здоровья сервиса: жив ли бекенд.
   */
  @get
  @route("/health")
  check(): HealthStatus;
}

interface EventTypes {
  /**
   * Список всех типов встреч.
   *
   * Доступен и Владельцу, и Гостю: гость по нему выбирает формат звонка.
   */
  @get
  @route("/event-types")
  list(): EventType[];

  /**
   * Создать Тип встречи.
   *
   * Действие Владельца: задать новый формат звонка.
   */
  @post
  @route("/event-types")
  create(...EventTypeCreate): {
      @statusCode
      _: "201";

      /**
       * Тип встречи создан.
       */
      ...EventType;
    };

  /**
   * Изменить Тип встречи.
   *
   * Действие Владельца: поправить название, описание или длительность
   * без пересоздания. 404, если тип не найден.
   */
  @put
  @route("/event-types/{id}")
  update(@path id: string, ...EventTypeUpdate): EventType | ApiError;

  /**
   * Удалить Тип встречи.
   *
   * Действие Владельца: гости больше не записываются на этот формат.
   * 404, если тип не найден.
   */
  @delete
  @route("/event-types/{id}")
  delete(@path id: string): void | ApiError;
}

interface Availability {
  /**
   * Свободные Слоты выбранного Типа встречи на окно записи:
   * 14 календарных дней с завтрашнего дня, рабочие часы 09:00–18:00 Europe/Moscow.
   * 404, если тип не найден.
   */
  @get
  @route("/event-types/{id}/availability")
  list(@path id: string): Slot[] | ApiError;
}

interface Meetings {
  /**
   * Предстоящие Встречи всех типов для Владельца.
   *
   * Только Встречи, которые ещё не закончились (от текущего момента
   * Europe/Moscow), отсортированные по возрастанию начала.
   */
  @get
  @route("/meetings")
  list(): UpcomingMeeting[];
}

interface Bookings {
  /**
   * Создать Бронирование: Гость занимает выбранный Слот
   * под Тип встречи, вводя имя и email.
   * 404, если тип не найден; 400, если данные Гостя или Слот некорректны
   * (вне окна записи или рабочих часов); 409, если время уже занято
   * другой Встречей — интервалы Встреч не пересекаются.
   */
  @post
  @route("/event-types/{id}/bookings")
  create(@path id: string, ...BookingCreate): {
      @statusCode
      _: "201";

      /**
       * Бронирование создано — Встреча подтверждена.
       */
      ...Meeting;
    } | {
      @statusCode
      _: "400";

      /**
       * Данные Гостя или Слот некорректны.
       */
      ...ApiError;
    } | {
      @statusCode
      _: "404";

      /**
       * Тип встречи не найден.
       */
      ...ApiError;
    } | {
      @statusCode
      _: "409";

      /**
       * Слот пересекается с существующей Встречей.
       */
      ...ApiError;
    };
}
