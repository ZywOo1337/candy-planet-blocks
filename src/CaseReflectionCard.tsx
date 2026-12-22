import { useState } from 'react';
import { Check, ChevronRight, Compass } from 'lucide-react';
import type { CaseReflection } from './caseReflections.ts';

interface Props {
  reflection: CaseReflection;
  alreadyAnswered: boolean;
  onAnswered: () => void;
}

export function CaseReflectionCard({ reflection, alreadyAnswered, onAnswered }: Props) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const answer = reflection.choices.find(choice => choice.id === chosenId);

  return <details className="case-reflection">
    <summary><Compass size={17} />再想一步 {alreadyAnswered && <Check size={17} aria-label="已完成" />}</summary>
    <div className="case-reflection-body">
      <h3 id="case-reflection-question">{reflection.question}</h3>
      <div className="reflection-choices" role="group" aria-labelledby="case-reflection-question">
        {reflection.choices.map(choice => (
          <button key={choice.id} type="button" aria-pressed={chosenId === choice.id} disabled={Boolean(answer?.correct)}
            onClick={() => {
              setChosenId(choice.id);
              if (choice.correct) onAnswered();
            }}><ChevronRight size={15} />{choice.label}</button>
        ))}
      </div>
      {answer && <p className={answer.correct ? 'reflection-correct' : 'reflection-retry'} role="status">
        <strong>{answer.correct ? '答对了。' : '再想想。'}</strong>{answer.feedback}
      </p>}
    </div>
  </details>;
}
