import React, { useState, useEffect } from 'react';
import { 
  Edit2, 
  Trash2, 
  Check, 
  X, 
  ChevronDown, 
  Plus,
  HelpCircle, 
  AlignLeft, 
  CheckSquare, 
  Type, 
  CircleDot 
} from 'lucide-react';
import { db } from '../../../firebase/config';
import { doc, updateDoc } from 'firebase/firestore';
import { toast } from 'react-hot-toast';

const answerTypes = [
  'Short Answer',
  'Paragraph',
  'Multiple Choice',
  'Checkbox',
  'Dropdown Menu'
];

const getTypeIcon = (type) => {
  switch (type) {
    case 'Short Answer':
      return <Type size={15} />;
    case 'Paragraph':
      return <AlignLeft size={15} />;
    case 'Multiple Choice':
      return <CircleDot size={15} />;
    case 'Checkbox':
      return <CheckSquare size={15} />;
    case 'Dropdown Menu':
      return <ChevronDown size={15} />;
    default:
      return <HelpCircle size={15} />;
  }
};

const getTypeBadgeClass = (type) => {
  switch (type) {
    case 'Short Answer':
      return 'bg-teal-50 dark:bg-teal-950/20 text-teal-700 dark:text-teal-400 border-teal-200/50 dark:border-teal-900/30';
    case 'Paragraph':
      return 'bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 border-purple-200/50 dark:border-purple-900/30';
    case 'Multiple Choice':
      return 'bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border-blue-200/50 dark:border-blue-900/30';
    case 'Checkbox':
      return 'bg-indigo-50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 border-indigo-200/50 dark:border-indigo-900/30';
    case 'Dropdown Menu':
      return 'bg-amber-50 dark:bg-amber-955/20 text-amber-705 dark:text-amber-400 border-amber-200/50 dark:border-amber-900/30';
    default:
      return 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-400 border-slate-200 dark:border-slate-800';
  }
};

const DynamicQuestionBuilder = ({ productId, stageId, question, index, allStages }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    questionTitle: question.questionTitle || '',
    description: question.description || '',
    required: question.required || false,
    answerType: question.answerType || 'Short Answer',
    options: question.options || []
  });

  // Local interactive states for full working persistent form mode!
  const [selectedChoice, setSelectedChoice] = useState(
    question.answerType === 'Multiple Choice' 
      ? (Array.isArray(question.answer) ? question.answer : (question.answer ? [question.answer] : [])) 
      : []
  );
  const [selectedCheckboxes, setSelectedCheckboxes] = useState(
    question.answerType === 'Checkbox' ? (question.answer || []) : []
  );
  const [selectedDropdown, setSelectedDropdown] = useState(
    question.answerType === 'Dropdown Menu' ? (question.answer || '') : ''
  );
  const [textAnswer, setTextAnswer] = useState(
    ['Short Answer', 'Paragraph'].includes(question.answerType) ? (question.answer || '') : ''
  );

  // Sync state when question mounts, or when format/ID changes, avoiding snapshot race conditions
  useEffect(() => {
    setSelectedChoice(
      question.answerType === 'Multiple Choice' 
        ? (Array.isArray(question.answer) ? question.answer : (question.answer ? [question.answer] : [])) 
        : []
    );
    setSelectedCheckboxes(question.answerType === 'Checkbox' ? (question.answer || []) : []);
    setSelectedDropdown(question.answerType === 'Dropdown Menu' ? (question.answer || '') : '');
    setTextAnswer(['Short Answer', 'Paragraph'].includes(question.answerType) ? (question.answer || '') : '');
  }, [question.id, question.answerType]);

  const saveAnswerToDatabase = async (newAnswer) => {
    try {
      const updatedStages = allStages.map(s => {
        if (s.id === stageId) {
          const updatedQuestions = (s.questions || []).map(q => {
            if (q.id === question.id) {
              return { ...q, answer: newAnswer };
            }
            return q;
          });
          return { ...s, questions: updatedQuestions };
        }
        return s;
      });

      await updateDoc(doc(db, 'products', productId), {
        stages: updatedStages
      });
    } catch (error) {
      console.error("Failed to save answer:", error);
    }
  };

  const handleSelectChoice = (opt) => {
    let newChoices;
    if (selectedChoice.includes(opt)) {
      newChoices = selectedChoice.filter(c => c !== opt);
    } else {
      newChoices = [...selectedChoice, opt];
    }
    setSelectedChoice(newChoices);
    saveAnswerToDatabase(newChoices);
  };

  const toggleCheckbox = (opt) => {
    let newCheckboxes;
    if (selectedCheckboxes.includes(opt)) {
      newCheckboxes = selectedCheckboxes.filter(c => c !== opt);
    } else {
      newCheckboxes = [...selectedCheckboxes, opt];
    }
    setSelectedCheckboxes(newCheckboxes);
    saveAnswerToDatabase(newCheckboxes);
  };

  const handleDropdownChange = (val) => {
    setSelectedDropdown(val);
    saveAnswerToDatabase(val);
  };

  // Automatically open edit mode for new questions
  useEffect(() => {
    if (question.questionTitle === 'New Question') {
      setIsEditing(true);
    }
  }, [question.questionTitle]);

  const handleTypeChange = (newType) => {
    let updatedOpts = [...formData.options];
    if (['Multiple Choice', 'Checkbox', 'Dropdown Menu'].includes(newType)) {
      if (updatedOpts.length === 0) {
        updatedOpts = ['Option 1', 'Option 2'];
      }
    } else {
      updatedOpts = [];
    }
    setFormData({
      ...formData,
      answerType: newType,
      options: updatedOpts
    });
  };

  const handleAddOptionLocal = () => {
    if (formData.options.length >= 8) {
      toast.error("Maximum 8 options allowed");
      return;
    }
    const nextNum = formData.options.length + 1;
    setFormData({
      ...formData,
      options: [...formData.options, `Option ${nextNum}`]
    });
  };

  const handleUpdateOptionLocal = (idx, value) => {
    const updatedOpts = [...formData.options];
    updatedOpts[idx] = value;
    setFormData({
      ...formData,
      options: updatedOpts
    });
  };

  const handleDeleteOptionLocal = (idx) => {
    const updatedOpts = formData.options.filter((_, i) => i !== idx);
    setFormData({
      ...formData,
      options: updatedOpts
    });
  };

  const handleSave = async () => {
    if (!formData.questionTitle.trim()) {
      toast.error("Question title cannot be empty");
      return;
    }
    try {
      const updatedStages = allStages.map(s => {
        if (s.id === stageId) {
          const updatedQuestions = (s.questions || []).map(q => {
            if (q.id === question.id) {
              const clearedAnswer = formData.answerType === q.answerType ? (q.answer || '') : '';
              return { 
                ...q, 
                ...formData, 
                answer: clearedAnswer,
                updatedAt: new Date().toISOString() 
              };
            }
            return q;
          });
          return { ...s, questions: updatedQuestions };
        }
        return s;
      });

      await updateDoc(doc(db, 'products', productId), {
        stages: updatedStages
      });
      setIsEditing(false);
      toast.success("Question saved");
    } catch (error) {
      console.error(error);
      toast.error("Failed to save question");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this question?")) return;
    try {
      const updatedStages = allStages.map(s => {
        if (s.id === stageId) {
          const updatedQuestions = (s.questions || []).filter(q => q.id !== question.id);
          return { ...s, questions: updatedQuestions };
        }
        return s;
      });

      await updateDoc(doc(db, 'products', productId), {
        stages: updatedStages
      });
      toast.success("Question deleted");
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete question");
    }
  };

  const hasOptions = ['Multiple Choice', 'Checkbox', 'Dropdown Menu'].includes(formData.answerType);

  if (isEditing) {
    return (
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border-l-4 border-l-blue-600 border border-gray-200 dark:border-gray-700 shadow-md space-y-5 transition-all">
        {/* Row 1: Title Input & Dropdown Selector */}
        <div className="flex flex-col md:flex-row gap-4 items-start">
          <div className="flex-1 w-full space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
              Question Title
            </label>
            <input 
              type="text" 
              value={formData.questionTitle}
              onChange={e => setFormData({...formData, questionTitle: e.target.value})}
              placeholder="e.g., What is the capacity of the unit?"
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 dark:text-white transition-all font-semibold"
              autoFocus
            />
          </div>
          
          <div className="w-full md:w-56 space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
              Answer Type
            </label>
            <div className="relative">
              <select
                value={formData.answerType}
                onChange={e => handleTypeChange(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 dark:text-white transition-all font-bold cursor-pointer appearance-none"
              >
                {answerTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                {getTypeIcon(formData.answerType)}
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400">
                <ChevronDown size={14} />
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Description Input */}
        <div className="space-y-1">
          <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
            Description / Help Text (Optional)
          </label>
          <input 
            type="text" 
            value={formData.description}
            onChange={e => setFormData({...formData, description: e.target.value})}
            placeholder="e.g., Verify model number plate on the rear panel..."
            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 dark:text-white transition-all font-medium text-slate-500 dark:text-slate-400"
          />
        </div>

        {/* Row 3: Option Builder (Multiple Choice, Checkbox, Dropdown) */}
        {hasOptions && (
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
              Answer Options ({formData.options.length})
            </label>
            <div className="space-y-2.5 max-w-xl">
              {formData.options.map((option, idx) => (
                <div key={idx} className="flex items-center gap-3 group">
                  {formData.answerType === 'Checkbox' ? (
                    <div className="w-5 h-5 border-2 border-slate-300 dark:border-slate-600 rounded-md shrink-0" />
                  ) : (
                    <div className="w-5 h-5 border-2 border-slate-300 dark:border-slate-600 rounded-full shrink-0" />
                  )}
                  <input 
                    type="text"
                    value={option}
                    onChange={e => handleUpdateOptionLocal(idx, e.target.value)}
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 px-3 py-1.5 text-sm bg-white dark:bg-gray-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/25 text-gray-900 dark:text-white transition-all font-medium"
                  />
                  {formData.options.length > 1 && (
                    <button 
                      type="button"
                      onClick={() => handleDeleteOptionLocal(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg transition-all"
                      title="Remove Option"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              ))}
              
              {formData.options.length < 8 && (
                <button
                  type="button"
                  onClick={handleAddOptionLocal}
                  className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/10 px-3 py-2 rounded-xl transition-all"
                >
                  <Plus size={14} />
                  <span>Add Option</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 4: Footer toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4">
            {/* Required field slide toggle */}
            <div className="flex items-center gap-2">
              <label className="relative inline-flex items-center cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  checked={formData.required}
                  onChange={e => setFormData({...formData, required: e.target.checked})}
                  className="sr-only peer"
                />
                <div className="w-9 h-5.5 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2.5px] after:left-[2.5px] after:bg-white after:border-gray-300 dark:after:border-gray-700 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-450 select-none">Required Response</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 justify-end">
            <button 
              type="button"
              onClick={handleDelete}
              className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all"
              title="Delete Question"
            >
              <Trash2 size={16} />
            </button>
            <div className="w-px h-6 bg-slate-100 dark:bg-slate-800 hidden sm:block" />
            <button 
              type="button"
              onClick={() => {
                if (question.questionTitle === 'New Question') {
                  handleDelete();
                } else {
                  setIsEditing(false);
                }
              }} 
              className="px-4 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button 
              type="button"
              onClick={handleSave} 
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl transition-all shadow-md shadow-blue-500/10 active:scale-95"
            >
              <Check size={14} />
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800/80 p-5 rounded-2xl border border-gray-150/80 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-gray-200 dark:hover:border-gray-650 transition-all duration-200 flex flex-col sm:flex-row gap-4 group">
      <div className="flex-1 space-y-3">
        <div>
          <div className="flex items-center flex-wrap gap-3">
            <h6 className="font-bold text-gray-900 dark:text-white text-base leading-snug flex items-center gap-1.5 animate-fade-in">
              <span className="text-blue-600 dark:text-blue-400 font-extrabold">Q{index + 1}.</span>
              <span>{question.questionTitle}</span>
              {question.required && <span className="text-rose-500 select-none ml-0.5">*</span>}
            </h6>
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[9px] font-extrabold border select-none transition-all ${getTypeBadgeClass(question.answerType)}`}>
              {getTypeIcon(question.answerType)}
              <span className="uppercase tracking-wider">{question.answerType}</span>
            </span>
          </div>
          {question.description && (
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 font-medium leading-relaxed">
              {question.description}
            </p>
          )}
        </div>
        
        {/* Interactive Premium Form Fields */}
        <div className="space-y-3.5 max-w-xl pt-1">
          {question.answerType === 'Short Answer' && (
            <div className="w-full max-w-md">
              <input
                type="text"
                value={textAnswer}
                onChange={e => setTextAnswer(e.target.value)}
                onBlur={() => saveAnswerToDatabase(textAnswer)}
                placeholder="Type short answer here..."
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 dark:text-white transition-all shadow-sm font-medium placeholder-slate-400/70"
              />
            </div>
          )}

          {question.answerType === 'Paragraph' && (
            <div className="w-full max-w-xl">
              <textarea
                value={textAnswer}
                onChange={e => setTextAnswer(e.target.value)}
                onBlur={() => saveAnswerToDatabase(textAnswer)}
                placeholder="Type long paragraph answer here..."
                rows={3}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 dark:text-white transition-all shadow-sm font-medium placeholder-slate-400/70 resize-none"
              />
            </div>
          )}

          {question.answerType === 'Multiple Choice' && (question.options || []).map((opt, i) => (
            <div 
              key={i} 
              onClick={() => handleSelectChoice(opt)}
              className="flex items-center gap-3 cursor-pointer group select-none max-w-md p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-all"
            >
              <div className={`w-5 h-5 border-2 rounded-full shrink-0 flex items-center justify-center transition-all duration-200 ${
                selectedChoice.includes(opt) 
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/30' 
                  : 'border-slate-350 dark:border-slate-650 group-hover:border-blue-500'
              }`}>
                {selectedChoice.includes(opt) && (
                  <div className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-scale-up" />
                )}
              </div>
              <span className={`text-sm transition-colors ${
                selectedChoice.includes(opt) 
                  ? 'text-blue-600 dark:text-blue-400 font-bold' 
                  : 'text-slate-655 dark:text-slate-305 font-medium'
              }`}>{opt}</span>
            </div>
          ))}

          {question.answerType === 'Checkbox' && (question.options || []).map((opt, i) => {
            const isChecked = selectedCheckboxes.includes(opt);
            return (
              <div 
                key={i} 
                onClick={() => toggleCheckbox(opt)}
                className="flex items-center gap-3 cursor-pointer group select-none max-w-md p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-all"
              >
                <div className={`w-5 h-5 border-2 rounded-md shrink-0 flex items-center justify-center transition-all duration-150 ${
                  isChecked 
                    ? 'border-blue-600 bg-blue-600 text-white' 
                    : 'border-slate-350 dark:border-slate-650 group-hover:border-blue-500'
                }`}>
                  {isChecked && (
                    <Check size={11} strokeWidth={3.5} />
                  )}
                </div>
                <span className={`text-sm transition-colors ${
                  isChecked 
                    ? 'text-blue-600 dark:text-blue-400 font-bold' 
                    : 'text-slate-655 dark:text-slate-305 font-medium'
                }`}>{opt}</span>
              </div>
            );
          })}

          {question.answerType === 'Dropdown Menu' && (
            <div className="relative max-w-xs">
              <select
                value={selectedDropdown}
                onChange={e => handleDropdownChange(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer appearance-none"
              >
                <option value="" disabled>Select Choice Option</option>
                {(question.options || []).map((opt, idx) => (
                  <option key={idx} value={opt}>{opt}</option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400">
                <ChevronDown size={14} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons Panel */}
      <div className="flex sm:flex-col items-center gap-2 shrink-0 self-end sm:self-start opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={() => setIsEditing(true)}
          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all"
          title="Edit Question"
        >
          <Edit2 size={16} />
        </button>
        <button 
          onClick={handleDelete}
          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all"
          title="Delete Question"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};

export default DynamicQuestionBuilder;
