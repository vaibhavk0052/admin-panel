import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus } from 'lucide-react';
import { db } from '../../../firebase/config';
import { doc, updateDoc } from 'firebase/firestore';
import DynamicQuestionBuilder from './DynamicQuestionBuilder';
import { toast } from 'react-hot-toast';

const StageAccordion = ({ productId, stage, index, totalStages, allStages, onDelete, onUpdate, onMoveUp, onMoveDown }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [stageName, setStageName] = useState(stage.stageName);
  
  const questions = stage.questions || [];

  const handleSaveStageName = () => {
    onUpdate(stageName);
    setIsEditing(false);
  };

  const handleAddQuestion = async () => {
    try {
      const newQuestion = {
        id: 'q_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        questionTitle: 'New Question',
        description: '',
        required: false,
        answerType: 'Short Answer',
        options: [],
        createdAt: new Date().toISOString()
      };

      const updatedStages = allStages.map(s => {
        if (s.id === stage.id) {
          return {
            ...s,
            questions: [...(s.questions || []), newQuestion]
          };
        }
        return s;
      });

      await updateDoc(doc(db, 'products', productId), {
        stages: updatedStages
      });
      toast.success("Question added");
    } catch (error) {
      console.error(error);
      toast.error("Failed to add question");
    }
  };

  return (
    <div 
      className={`bg-white dark:bg-gray-800 rounded-2xl border transition-all duration-300 shadow-[0_4px_20px_rgb(0,0,0,0.01)] ${
        isOpen 
          ? 'border-blue-200 dark:border-blue-900/50 shadow-md shadow-blue-500/5 border-l-4 border-l-blue-600' 
          : 'border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700 border-l-4 border-l-gray-300 dark:border-l-gray-700 hover:border-l-blue-500 dark:hover:border-l-blue-500'
      }`}
    >
      <div 
        className="px-5 py-4 flex items-center justify-between cursor-pointer"
        onClick={() => !isEditing && setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-4 flex-1">
          {/* Step Indicator */}
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold shadow-sm border border-blue-100/50 dark:border-blue-800/30 select-none text-sm">
            {index + 1}
          </div>
          
          {isEditing ? (
            <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
              <input 
                type="text" 
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                className="px-3 py-1.5 border border-blue-300 dark:border-blue-800 rounded-xl text-sm bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleSaveStageName()}
              />
              <button 
                onClick={handleSaveStageName} 
                className="text-xs font-semibold px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Save
              </button>
              <button 
                onClick={() => setIsEditing(false)} 
                className="text-xs font-medium px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white select-none">
                {stage.stageName}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 select-none">
                {questions.length} {questions.length === 1 ? 'Question' : 'Questions'} configured
              </p>
            </div>
          )}
        </div>
        
        {/* Actions Menu */}
        <div className="flex items-center gap-2 flex-wrap" onClick={e => e.stopPropagation()}>
          {index > 0 && (
            <button 
              onClick={onMoveUp}
              className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100/60 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 rounded-xl border border-slate-200/30 dark:border-slate-700/30 transition-all active:scale-95 shadow-sm"
              title="Move Up"
            >
              Move Up
            </button>
          )}
          {index < totalStages - 1 && (
            <button 
              onClick={onMoveDown}
              className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100/60 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 rounded-xl border border-slate-200/30 dark:border-slate-700/30 transition-all active:scale-95 shadow-sm"
              title="Move Down"
            >
              Move Down
            </button>
          )}
          <button 
            onClick={() => setIsEditing(true)}
            className="px-3.5 py-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-450 bg-amber-50 dark:bg-amber-955/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 rounded-xl border border-amber-250/30 dark:border-amber-900/30 transition-all active:scale-95 shadow-sm"
            title="Edit Stage Name"
          >
            Edit
          </button>
          <button 
            onClick={onDelete}
            className="px-3.5 py-1.5 text-xs font-extrabold text-rose-700 dark:text-rose-450 bg-rose-50 dark:bg-rose-955/20 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-xl border border-rose-250/30 dark:border-rose-900/30 transition-all active:scale-95 shadow-sm"
            title="Delete Stage"
          >
            Delete
          </button>
          
          <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block"></div>
          
          <button 
            onClick={() => setIsOpen(!isOpen)}
            className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all border active:scale-95 shadow-sm ${
              isOpen 
                ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700' 
                : 'bg-blue-50 dark:bg-blue-955 text-blue-650 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 hover:bg-blue-100'
            }`}
          >
            {isOpen ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-gray-100 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-900/10"
          >
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h5 className="text-sm font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                  Checking List Fields
                </h5>
                <button 
                  onClick={handleAddQuestion}
                  className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 px-3.5 py-2 rounded-xl transition-all active:scale-95 shadow-sm border border-blue-100/50 dark:border-blue-900/20"
                >
                  <Plus size={14} />
                  <span>Add Checklist Field</span>
                </button>
              </div>

              {questions.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl text-gray-400 dark:text-gray-550">
                  <p className="font-semibold text-sm">No checklist fields configured yet</p>
                  <p className="text-xs text-gray-400 mt-1 mb-4">Add questions or input fields to verify during this stage.</p>
                  <button 
                    onClick={handleAddQuestion}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-all"
                  >
                    <Plus size={14} />
                    Add First Field
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {questions.map((question, qIndex) => (
                    <DynamicQuestionBuilder 
                      key={question.id}
                      productId={productId}
                      stageId={stage.id}
                      question={question}
                      index={qIndex}
                      allStages={allStages}
                    />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StageAccordion;
