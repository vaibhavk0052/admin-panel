import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Plus, Layers, ClipboardList } from 'lucide-react';
import { db } from '../../firebase/config';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { toast } from 'react-hot-toast';
import StageAccordion from './components/StageAccordion';
import StageQAPanel from './components/StageQAPanel';

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [stages, setStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('manage'); // 'manage' | 'qa'

  useEffect(() => {
    // Listen to product details and stages in real-time
    const docRef = doc(db, 'products', id);
    const unsub = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setProduct({ id: docSnap.id, ...data });
        setStages(data.stages || []);
        setLoading(false);
      } else {
        toast.error("Product not found");
        navigate('/products');
      }
    }, (error) => {
      console.error("Error loading product: ", error);
      toast.error("Failed to load product details");
      setLoading(false);
    });

    return () => unsub();
  }, [id, navigate]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newStageName, setNewStageName] = useState('');

  const handleOpenAddModal = () => {
    setNewStageName('');
    setIsAddModalOpen(true);
  };

  const submitAddStage = async () => {
    if (!newStageName || !newStageName.trim()) return;

    try {
      const newStage = {
        id: 'stage_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        stageName: newStageName.trim(),
        stageOrder: stages.length + 1,
        questions: [],
        createdAt: new Date().toISOString()
      };

      const updatedStages = [...stages, newStage];

      await updateDoc(doc(db, 'products', id), {
        stages: updatedStages
      });
      setIsAddModalOpen(false);
      toast.success("Stage added successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add stage");
    }
  };

  const handleDeleteStage = async (stageId) => {
    if (!window.confirm("Are you sure you want to delete this stage and all its questions?")) return;
    try {
      const updatedStages = stages
        .filter(s => s.id !== stageId)
        .map((s, idx) => ({ ...s, stageOrder: idx + 1 }));

      await updateDoc(doc(db, 'products', id), {
        stages: updatedStages
      });
      toast.success("Stage deleted successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete stage");
    }
  };

  const handleUpdateStage = async (stageId, newName) => {
    if (!newName || !newName.trim()) return;
    try {
      const updatedStages = stages.map(s => {
        if (s.id === stageId) {
          return { ...s, stageName: newName.trim(), updatedAt: new Date().toISOString() };
        }
        return s;
      });

      await updateDoc(doc(db, 'products', id), {
        stages: updatedStages
      });
      toast.success("Stage updated");
    } catch (err) {
      console.error(err);
      toast.error("Failed to update stage");
    }
  };

  const handleMoveStage = async (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === stages.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const updatedStages = [...stages];

    const temp = updatedStages[index];
    updatedStages[index] = updatedStages[targetIndex];
    updatedStages[targetIndex] = temp;

    const finalStages = updatedStages.map((s, idx) => ({ ...s, stageOrder: idx + 1 }));

    try {
      await updateDoc(doc(db, 'products', id), {
        stages: finalStages
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to reorder stages");
    }
  };

  // Total Q&A stats for tab badge
  const allQuestions = stages.flatMap(s => s.questions || []);
  const answeredCount = allQuestions.filter(q => {
    const a = q.answer;
    if (!a && a !== 0 && a !== false) return false;
    if (Array.isArray(a)) return a.length > 0;
    if (typeof a === 'string') return a.trim() !== '';
    return true;
  }).length;

  if (loading || !product) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <div className="text-gray-500 ml-3 font-medium">Loading product details...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/products')}
            className="p-2 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg transition-all duration-200 border border-slate-200 dark:border-slate-700 shadow-sm"
            title="Back to Catalog"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              {product.productName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
              {product.brand} · {product.category} · ID: {product.id}
            </p>
          </div>
        </div>

        {activeTab === 'manage' && (
          <button
            onClick={handleOpenAddModal}
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 shadow-sm"
          >
            <Plus size={16} />
            <span>Add Stage</span>
          </button>
        )}
      </div>

      {/* Tab Switch */}
      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-xl w-fit border border-slate-200 dark:border-slate-700">
        <button
          onClick={() => setActiveTab('manage')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
            activeTab === 'manage'
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Layers size={15} />
          <span>Manage Stages</span>
          {stages.length > 0 && (
            <span className="px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-[10px] font-extrabold rounded-md">
              {stages.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('qa')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
            activeTab === 'qa'
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <ClipboardList size={15} />
          <span>View Q&amp;A</span>
          {allQuestions.length > 0 && (
            <span className={`px-1.5 py-0.5 text-[10px] font-extrabold rounded-md ${
              answeredCount === allQuestions.length
                ? 'bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400'
                : 'bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400'
            }`}>
              {answeredCount}/{allQuestions.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === 'manage' ? (
          <motion.div
            key="manage"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {stages.length === 0 ? (
              <div className="bg-white/50 dark:bg-gray-850/50 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-16 text-center shadow-[0_8px_30px_rgb(0,0,0,0.01)]">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-4 border border-blue-100/50 dark:border-blue-900/30">
                  <Layers size={28} />
                </div>
                <h4 className="text-xl font-bold text-gray-900 dark:text-white">No Stages Configured</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 max-w-sm mx-auto">
                  Build your dynamic checklist by defining your first operational stage.
                </p>
                <button
                  onClick={handleOpenAddModal}
                  className="mt-6 inline-flex items-center gap-2 bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 px-5 py-2.5 rounded-xl font-semibold transition-all shadow-md active:scale-95"
                >
                  <Plus size={18} />
                  Create First Stage
                </button>
              </div>
            ) : (
              stages.map((stage, index) => (
                <StageAccordion
                  key={stage.id}
                  productId={id}
                  stage={stage}
                  index={index}
                  totalStages={stages.length}
                  allStages={stages}
                  onDelete={() => handleDeleteStage(stage.id)}
                  onUpdate={(name) => handleUpdateStage(stage.id, name)}
                  onMoveUp={() => handleMoveStage(index, 'up')}
                  onMoveDown={() => handleMoveStage(index, 'down')}
                />
              ))
            )}
          </motion.div>
        ) : (
          <motion.div
            key="qa"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <StageQAPanel stages={stages} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Stage Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsAddModalOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="relative w-full max-w-md bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-2xl p-6 overflow-hidden z-10"
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 to-indigo-600" />

              <div className="space-y-4">
                <div>
                  <h4 className="text-xl font-bold text-gray-900 dark:text-white">Add Product Stage</h4>
                  <p className="text-xs text-gray-450 dark:text-gray-400 mt-1 leading-relaxed">
                    Create a new operational stage checkpoint for this product workflow.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-505 select-none">
                    Stage Name
                  </label>
                  <input
                    type="text"
                    value={newStageName}
                    onChange={e => setNewStageName(e.target.value)}
                    placeholder="e.g., Pre-installation Survey"
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-905 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-gray-900 dark:text-white transition-all shadow-sm"
                    autoFocus
                    onKeyDown={e => {
                      if (e.key === 'Enter') submitAddStage();
                    }}
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2.5 border-t border-gray-50 dark:border-gray-700/50">
                  <button
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4.5 py-2 text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 bg-gray-100 dark:bg-gray-700 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitAddStage}
                    disabled={!newStageName.trim()}
                    className="flex items-center gap-1.5 px-5 py-2 text-xs font-extrabold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl transition-all shadow-md shadow-blue-500/10 active:scale-95 disabled:opacity-50"
                  >
                    <Plus size={14} />
                    <span>Create Stage</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProductDetails;
