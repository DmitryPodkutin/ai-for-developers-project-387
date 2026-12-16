import { useEffect, useState } from 'react'
import { Badge, Card, Container, Stack, Text, Title } from '@mantine/core'
import { meetingsList } from '../api'
import type { UpcomingMeeting } from '../api'
import '../api-client'

type MeetingsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; meetings: UpcomingMeeting[] }

const DATE_FORMAT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const TIME_FORMAT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  hour: '2-digit',
  minute: '2-digit',
})

function formatMeetingDate(meeting: UpcomingMeeting): string {
  return DATE_FORMAT.format(new Date(meeting.start))
}

function formatMeetingTime(meeting: UpcomingMeeting): string {
  const start = TIME_FORMAT.format(new Date(meeting.start))
  const end = TIME_FORMAT.format(new Date(meeting.end))
  return `${start} – ${end}`
}

export function EventsPage() {
  const [state, setState] = useState<MeetingsState>({ status: 'loading' })

  useEffect(() => {
    void loadMeetings()
  }, [])

  async function loadMeetings() {
    const response = await meetingsList()
    if (response.error) {
      setState({ status: 'error' })
      return
    }
    setState({ status: 'success', meetings: response.data ?? [] })
  }

  return (
    <Container size={1024} py="xl">
      <Title order={1} mb="md">
        Предстоящие события
      </Title>
      {state.status === 'loading' && <Text c="dimmed">Загружаем события…</Text>}
      {state.status === 'error' && (
        <Text c="red">Не удалось загрузить события. Попробуйте позже.</Text>
      )}
      {state.status === 'success' && state.meetings.length === 0 && (
        <Text c="dimmed">Нет предстоящих событий. Записавшиеся гости появятся здесь.</Text>
      )}
      {state.status === 'success' && state.meetings.length > 0 && (
        <Stack gap="sm">
          {state.meetings.map((meeting) => (
            <Card
              key={meeting.id}
              component="article"
              withBorder
              radius="md"
              padding="lg"
              shadow="sm"
            >
              <Stack gap="xs">
                <Title order={2} size="h4">
                  {meeting.eventTypeTitle}
                </Title>
                <Badge variant="light" color="orange" w="fit-content">
                  {meeting.eventTypeDurationMinutes} минут
                </Badge>
                <Text size="sm" c="dimmed">
                  {meeting.guestName}
                </Text>
                <Text size="sm" c="dimmed">
                  {meeting.guestEmail}
                </Text>
                <Text size="sm">{formatMeetingDate(meeting)}</Text>
                <Text size="sm">{formatMeetingTime(meeting)}</Text>
              </Stack>
            </Card>
          ))}
        </Stack>
      )}
    </Container>
  )
}
