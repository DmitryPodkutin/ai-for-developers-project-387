import { Badge, Button, Card, Container, List, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

const FEATURES = [
  'Выберите тип встречи и свободный слот на ближайшие 14 дней.',
  'Проверка конфликта при бронировании.',
  'Просмотр предстоящих событий в отдельном разделе.',
]

export function HomePage() {
  return (
    <Container size={1024} py={52}>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
        <Stack gap="md" align="flex-start">
          <Badge variant="white" color="gray" size="lg">
            Быстрая запись на звонок
          </Badge>
          <Title order={1} className="hero-title">
            Calendar
          </Title>
          <Text size="xl" c="dimmed">
            Один экран, понятные слоты, быстрая бронь. Выберите время и запишитесь на звонок без
            лишних шагов.
          </Text>
          <Button component={Link} to="/book" color="orange" size="lg" radius="md">
            Записаться&nbsp;→
          </Button>
        </Stack>
        <Card withBorder radius="lg" padding="lg" className="hero-card">
          <Title order={2} size="h3" mb="sm">
            Что доступно прямо сейчас
          </Title>
          <List spacing="xs" c="dimmed" size="sm">
            {FEATURES.map((feature) => (
              <List.Item key={feature}>{feature}</List.Item>
            ))}
          </List>
        </Card>
      </SimpleGrid>
    </Container>
  )
}
