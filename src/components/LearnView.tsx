import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { CheckCircle2, ArrowRight, ChevronLeft } from 'lucide-react';
import { LEARNING_COURSES } from '../chess/lessons';
import { getLegalDestinations } from '../chess/rules';
import type { UserProfile, UserSettings } from '../types/chess';
import { ChessBoard2D } from './ChessBoard2D';
import { ChessBoard3D } from './ChessBoard3D';
import { chessAudio } from '../audio/chessAudio';

interface LearnViewProps {
  settings: UserSettings;
  profile: UserProfile;
  onCompleteLesson: (lessonId: string) => void;
}

export const LearnView: React.FC<LearnViewProps> = ({ settings, profile, onCompleteLesson }) => {
  const [selectedCourseId, setSelectedCourseId] = useState(LEARNING_COURSES[0].id);
  const [stepIdx, setStepIdx] = useState(0);

  const course = LEARNING_COURSES.find((c) => c.id === selectedCourseId) || LEARNING_COURSES[0];
  const step = course.steps[stepIdx] || course.steps[0];

  const [fen, setFen] = useState(step.fen);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [completedStep, setCompletedStep] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setFen(step.fen);
    setSelectedSquare(null);
    setLastMove(null);
    setCompletedStep(false);
    setFeedback('');
  }, [step]);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const legalTargets = useMemo(() => {
    if (!selectedSquare || completedStep) return [];
    return getLegalDestinations(chess, selectedSquare).map((m) => ({
      to: m.to,
      isCapture: Boolean(m.captured || m.flags.includes('e')),
    }));
  }, [chess, selectedSquare, completedStep]);

  const handleSquareClick = (sq: string) => {
    if (completedStep) return;
    if (selectedSquare && legalTargets.some((t) => t.to === sq)) {
      const next = new Chess(fen);
      let mv;
      try {
        mv = next.move({ from: selectedSquare, to: sq, promotion: 'q' });
      } catch {
        setSelectedSquare(null);
        return;
      }
      if (!mv) return;
      if (!step.expectedSan || step.expectedSan.includes(mv.san)) {
        setFen(next.fen());
        setLastMove({ from: mv.from, to: mv.to });
        setCompletedStep(true);
        setFeedback(step.explanationAfter);
        chessAudio.playSuccess();
        onCompleteLesson(`${course.id}:${step.id}`);
      } else {
        setFeedback(`Try looking at the highlighted guidance—"${mv.san}" wasn't the lesson move.`);
        chessAudio.playError();
      }
      setSelectedSquare(null);
      return;
    }
    const piece = chess.get(sq as Square);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(sq === selectedSquare ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-full overflow-y-auto lg:overflow-hidden">
      {/* Left course catalog */}
      <aside className="w-full lg:w-[290px] shrink-0 bg-[#12151e] border-b lg:border-b-0 lg:border-r border-[#ede9df]/10 p-3 sm:p-4 overflow-y-auto space-y-2.5">
        <div>
          <h2 className="font-display text-lg text-[#ede9df]">Learning Academy</h2>
          <p className="text-xs text-[#989eab] mt-0.5">Interactive guided mastery path</p>
        </div>

        <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
          {LEARNING_COURSES.map((c) => {
            const doneCount = c.steps.filter((s) => profile.completedLessons.includes(`${c.id}:${s.id}`)).length;
            const active = c.id === course.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCourseId(c.id);
                  setStepIdx(0);
                }}
                className={`min-w-[200px] lg:min-w-0 lg:w-full text-left p-3 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  active ? 'bg-[#1c212e] border-[#c8a256]' : 'bg-[#161923] border-[#ede9df]/8 hover:border-[#ede9df]/25'
                }`}
              >
                <div className="text-[11px] text-[#c8a256] mb-0.5">{c.level} · {c.durationMin} min</div>
                <div className="text-sm font-semibold text-[#ede9df]">{c.title}</div>
                <div className="text-xs text-[#989eab] mt-1 font-mono-num">
                  {doneCount} / {c.steps.length} completed
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center board — respects global 3D / 2D switch */}
      <div className="flex-none lg:flex-1 flex items-center justify-center bg-[#0a0c10] p-3 sm:p-4 lg:p-8 h-[min(92vw,50dvh)] lg:h-full min-h-[260px]">
        {settings.renderMode === '3d' ? (
          <ChessBoard3D
            fen={fen}
            orientation="w"
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            lastMove={lastMove}
            onSquareClick={handleSquareClick}
            whitePieceSetId={settings.whitePieceSetId}
            blackPieceSetId={settings.blackPieceSetId}
            environmentId={settings.environmentId}
            cameraPreset="classic"
            animationIntensity={settings.animationIntensity}
            graphicsQuality={settings.graphicsQuality}
            showLegalMoves
            showLastMove
            showCoordinates
            ambientEffects={false}
            brightness={settings.brightness}
            pieceScale={settings.pieceScale}
            reducedMotion={settings.reducedMotion}
            arrows={completedStep ? [] : step.arrows}
            highlightSquares={completedStep ? [] : step.highlightSquares}
            interactive
            className="w-full h-full"
          />
        ) : (
          <ChessBoard2D
            fen={fen}
            orientation="w"
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            lastMove={lastMove}
            onSquareClick={handleSquareClick}
            showLegalMoves
            showLastMove
            showCoordinates
            theme={settings.boardColorTheme2D}
            arrows={completedStep ? [] : step.arrows}
            highlightSquares={completedStep ? [] : step.highlightSquares}
            reducedMotion={settings.reducedMotion}
            className="h-full max-h-full w-auto max-w-full"
          />
        )}
      </div>

      {/* Right coach panel */}
      <aside className="w-full lg:w-[320px] shrink-0 bg-[#12151e] border-t lg:border-t-0 lg:border-l border-[#ede9df]/10 p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="text-xs text-[#989eab] font-mono-num">
            Step {stepIdx + 1} of {course.steps.length}
          </div>
          <h3 className="font-display text-xl text-[#ede9df]">{step.title}</h3>
          <p className="text-sm text-[#c7cbd6] leading-relaxed">{step.instruction}</p>

          {step.expectedSan && !completedStep && (
            <div className="text-xs text-[#989eab] pt-2 border-t border-[#ede9df]/8">
              Play the target move directly on the board to complete this exercise.
            </div>
          )}

          {feedback && (
            <div className={`p-3.5 rounded-lg text-xs leading-relaxed border ${
              completedStep ? 'bg-[#192b22] border-[#4d9c6e]/40 text-[#9de3b6]' : 'bg-[#2b1a1d] border-[#b84c45]/40 text-[#f2a6a0]'
            }`}>
              {completedStep && (
                <div className="flex items-center gap-1.5 font-semibold mb-1 text-[#7fd49a]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Great Move</span>
                </div>
              )}
              {feedback}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-3 border-t border-[#ede9df]/10">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="px-3 py-2 rounded-lg bg-[#1a1e2a] disabled:opacity-40 text-xs text-[#ede9df] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (stepIdx < course.steps.length - 1) setStepIdx((i) => i + 1);
              else {
                const nextCourseIdx = (LEARNING_COURSES.findIndex((c) => c.id === course.id) + 1) % LEARNING_COURSES.length;
                setSelectedCourseId(LEARNING_COURSES[nextCourseIdx].id);
                setStepIdx(0);
              }
            }}
            className="flex-1 py-2 px-4 rounded-lg bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{stepIdx < course.steps.length - 1 ? 'Next Step' : 'Next Course'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
};
