import { useEffect, useMemo, useState } from 'react'
import {
  Anchor,
  Badge,
  Button,
  Card,
  Container,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { Link } from 'react-router'
import { availabilityList, bookingsCreate, eventTypesList } from '../api'
import type { EventType, GuestMeeting, Slot } from '../api'
import '../api-client'

type EventTypesState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; eventTypes: EventType[] }

type SlotsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; slots: Slot[] }

function dayKey(slot: Slot): string {
  return slot.start.slice(0, 10)
}

function dayLabel(day: string): string {
  const date = new Date(`${day}T00:00:00+03:00`)
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Moscow',
  }).format(date)
}

function slotTime(slot: Slot): string {
  return `${slot.start.slice(11, 16)}–${slot.end.slice(11, 16)}`
}

export function BookPage() {
  const [state, setState] = useState<EventTypesState>({ status: 'loading' })
  const [selectedType, setSelectedType] = useState<EventType | null>(null)
  const [slotsState, setSlotsState] = useState<SlotsState>({ status: 'idle' })
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)
  const [bookedMeeting, setBookedMeeting] = useState<GuestMeeting | null>(null)

  useEffect(() => {
    eventTypesList().then((response) => {
      if (response.error) {
        setState({ status: 'error' })
        return
      }
      setState({ status: 'success', eventTypes: response.data ?? [] })
    })
  }, [])

  const loadSlots = (eventType: EventType) => {
    setSlotsState({ status: 'loading' })

    availabilityList({ path: { id: eventType.id } }).then((response) => {
      if (response.error) {
        setSlotsState({ status: 'error' })
        return
      }
      const data = response.data
      const slots = Array.isArray(data) ? data : []
      setSlotsState({ status: 'success', slots })
      setSelectedDay(slots[0] !== undefined ? dayKey(slots[0]) : null)
    })
  }

  const chooseEventType = (eventType: EventType) => {
    setSelectedType(eventType)
    setSelectedSlot(null)
    setSelectedDay(null)
    setBookedMeeting(null)
    setConflictMessage(null)
    loadSlots(eventType)
  }

  const submitBooking = async () => {
    if (selectedType === null || selectedSlot === null) {
      return
    }
    setIsSubmitting(true)
    setConflictMessage(null)

    const response = await bookingsCreate({
      path: { id: selectedType.id },
      body: {
        guestName,
        guestEmail,
        start: selectedSlot.start,
        end: selectedSlot.end,
      },
    })
    setIsSubmitting(false)

    if (response.data) {
      setBookedMeeting(response.data)
      return
    }

    if (response.response?.status === 409) {
      setConflictMessage('Это время уже заняли. Выберите другой слот.')
      setSelectedSlot(null)
      loadSlots(selectedType)
      return
    }

    setConflictMessage('Не удалось забронировать. Попробуйте ещё раз.')
  }

  const days = useMemo(() => {
    if (slotsState.status !== 'success') {
      return []
    }
    return [...new Set(slotsState.slots.map(dayKey))]
  }, [slotsState])

  const daySlots = useMemo(() => {
    if (slotsState.status !== 'success' || selectedDay === null) {
      return []
    }
    return slotsState.slots.filter((slot) => dayKey(slot) === selectedDay)
  }, [slotsState, selectedDay])

  return (
    <Container size={1024} py="xl">
      <Title order={1} mb="md">
        Запись на звонок
      </Title>
      <Text c="dimmed" mb="xl">
        Выберите формат звонка — дальше покажем свободное время.
      </Text>
      {state.status === 'loading' && (
        <Stack align="center" py="xl">
          <Loader size="lg" />
          <Text c="dimmed">Загружаем типы встреч…</Text>
        </Stack>
      )}
      {state.status === 'error' && (
        <Text c="red">Не удалось загрузить типы встреч. Попробуйте позже.</Text>
      )}
      {state.status === 'success' && state.eventTypes.length === 0 && (
        <Text c="dimmed">Пока нет доступных видов звонков. Загляните позже.</Text>
      )}
      {state.status === 'success' && state.eventTypes.length > 0 && (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {state.eventTypes.map((eventType) => (
            <Card
              key={eventType.id}
              withBorder
              radius="md"
              padding="lg"
              shadow="sm"
              style={{ transition: 'transform 120ms ease' }}
              styles={{
                root: {
                  '&:hover': { transform: 'translateY(-2px)', boxShadow: 'var(--mantine-shadow-md)' },
                },
              }}
            >
              <Stack gap="xs" h="100%">
                <Title order={2} size="h4">
                  {eventType.title}
                </Title>
                <Badge variant="light" color="orange" w="fit-content">
                  {eventType.durationMinutes} минут
                </Badge>
                <Text size="sm" c="dimmed">
                  {eventType.description}
                </Text>
                <Button
                  variant={selectedType?.id === eventType.id ? 'filled' : 'light'}
                  onClick={() => chooseEventType(eventType)}
                  mt="auto"
                >
                  Выбрать «{eventType.title}»
                </Button>
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      )}

      {selectedType !== null && slotsState.status === 'loading' && (
        <Stack align="center" mt="xl">
          <Loader size="sm" />
          <Text c="dimmed">Загружаем свободные слоты…</Text>
        </Stack>
      )}
      {selectedType !== null && slotsState.status === 'error' && (
        <Text c="red" mt="xl">
          Не удалось загрузить свободные слоты. Попробуйте позже.
        </Text>
      )}
      {selectedType !== null && slotsState.status === 'success' && (
        <Stack mt="xl" gap="md">
          <Title order={2} size="h4">
            Свободные слоты: {selectedType.title}
          </Title>
          <SimpleGrid cols={{ base: 2, sm: 4, lg: 7 }} spacing="xs">
            {days.map((day) => (
              <Button
                key={day}
                variant={selectedDay === day ? 'filled' : 'light'}
                size="compact-sm"
                onClick={() => setSelectedDay(day)}
              >
                {dayLabel(day)}
              </Button>
            ))}
          </SimpleGrid>
          {daySlots.length > 0 ? (
            <SimpleGrid cols={{ base: 3, sm: 5, lg: 8 }} spacing="xs">
              {daySlots.map((slot) => (
                <Button
                  key={slot.start}
                  variant={selectedSlot?.start === slot.start ? 'filled' : 'outline'}
                  size="compact-sm"
                  onClick={() => setSelectedSlot(slot)}
                >
                  {slotTime(slot)}
                </Button>
              ))}
            </SimpleGrid>
          ) : (
            <Text c="dimmed">На этот день свободных слотов нет.</Text>
          )}
          {selectedSlot !== null && (
            <Text fw={500}>
              {selectedType.title} — {dayLabel(dayKey(selectedSlot))}, {slotTime(selectedSlot)}
            </Text>
          )}
          {conflictMessage !== null && (
            <Text c="red">{conflictMessage}</Text>
          )}
          {selectedSlot !== null && (
            <Card withBorder padding="lg" mt="md">
              <Title order={3} size="h5" mb="md">
                Подтвердите бронирование
              </Title>
              <Stack gap="sm">
                <Text fw={500}>Тема разговора: {selectedType.title}</Text>
                <TextInput
                  id="booking-guest-name"
                  label="Ваше имя"
                  placeholder="Мария Иванова"
                  value={guestName}
                  onChange={(event) => setGuestName(event.currentTarget.value)}
                  required
                />
                <TextInput
                  id="booking-guest-email"
                  label="Email"
                  placeholder="maria@example.com"
                  value={guestEmail}
                  onChange={(event) => setGuestEmail(event.currentTarget.value)}
                  required
                />
                <Button onClick={submitBooking} loading={isSubmitting}>
                  Забронировать
                </Button>
              </Stack>
            </Card>
          )}
        </Stack>
      )}

      {bookedMeeting !== null && selectedType !== null && (
        <Stack mt="xl" gap="sm">
          <Title order={2} size="h3">
            Встреча забронирована
          </Title>
          <Text>Формат: {selectedType.title}</Text>
          <Text>
            {dayLabel(dayKey(bookedMeeting))}, {slotTime(bookedMeeting)}
          </Text>
          <Text c="dimmed">
            Мы отправим подтверждение на {bookedMeeting.guestEmail}.
          </Text>
          <Text fw={500} mt="sm">
            Сохраните ссылку на встречу — по ней можно отменить запись:
          </Text>
          <Anchor component={Link} to={`/meeting/${bookedMeeting.secretId}`}>
            Ссылка на встречу
          </Anchor>
        </Stack>
      )}
    </Container>
  )
}
