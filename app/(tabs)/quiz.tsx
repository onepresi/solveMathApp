import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ModuleSection } from '@/components/quiz/module-section';
import { QuizSetupCard } from '@/components/quiz/quiz-setup-card';
import { Screen } from '@/components/ui/screen';
import { AppText } from '@/components/ui/text';
import { QUIZ_SECTIONS, type QuizModule } from '@/constants/quiz-modules';
import { DEFAULT_QUIZ_LENGTH, type QuizFeedbackMode, type QuizLength } from '@/types/quiz';

export default function QuizScreen() {
  const [count, setCount] = useState<QuizLength>(DEFAULT_QUIZ_LENGTH);
  const [feedback, setFeedback] = useState<QuizFeedbackMode>('instant');

  function startQuiz(module: QuizModule) {
    router.push({
      pathname: '/quiz/[moduleId]',
      params: { moduleId: module.id, count: String(count), feedback },
    });
  }

  return (
    <Screen title="Quiz" subtitle="Practice any undergraduate module">
      <QuizSetupCard count={count} feedback={feedback} onCountChange={setCount} onFeedbackChange={setFeedback} />

      {QUIZ_SECTIONS.map((section) => (
        <ModuleSection key={section.id} section={section} onSelect={startQuiz} />
      ))}

      <AppText variant="caption" muted style={styles.center}>
        Every quiz is freshly written by AI, so questions can occasionally contain mistakes.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
});
