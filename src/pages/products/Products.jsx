import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, Edit2, Trash2, X, Filter, Image as ImageIcon, Layers, Copy } from 'lucide-react';
import { db } from '../../firebase/config';
import { collection, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, writeBatch, getDocs } from 'firebase/firestore';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

// Default stages auto-assigned to every new product
const DEFAULT_STAGES = [
  {
    stageName: 'Pre-Installation Survey',
    questions: [
      { questionTitle: 'What is the installation site condition?', answerType: 'Short Answer', required: true, description: 'Describe the wall/floor/space condition at site.', options: [] },
      { questionTitle: 'Is the power supply adequate?', answerType: 'Multiple Choice', required: true, description: 'Check voltage and socket type.', options: ['Yes – Standard 220V', 'No – Needs upgrade', 'Partially ready'] },
      { questionTitle: 'Any existing units to be removed?', answerType: 'Checkbox', required: false, description: 'Select all that apply.', options: ['Old AC unit', 'Old wiring', 'Wall bracket'] }
    ]
  },
  {
    stageName: 'Technical Setup & Installation',
    questions: [
      { questionTitle: 'Model number verified on product?', answerType: 'Multiple Choice', required: true, description: 'Check the model number on the label/sticker.', options: ['Yes – Matches', 'No – Mismatch found'] },
      { questionTitle: 'Installation notes', answerType: 'Paragraph', required: false, description: 'Add any technical setup notes or special instructions.', options: [] },
      { questionTitle: 'Voltage at outlet (measured)', answerType: 'Short Answer', required: true, description: 'Use a voltmeter and record the exact reading.', options: [] }
    ]
  },
  {
    stageName: 'Quality Check & Testing',
    questions: [
      { questionTitle: 'Unit powers ON successfully?', answerType: 'Multiple Choice', required: true, description: 'Turn on the unit and verify it starts without error.', options: ['Yes', 'No – Error code', 'No – No response'] },
      { questionTitle: 'Remote / controls working?', answerType: 'Checkbox', required: false, description: 'Test all physical buttons and remote features.', options: ['Power button', 'Mode/function', 'Remote control', 'Display panel'] },
      { questionTitle: 'Test result summary', answerType: 'Paragraph', required: true, description: 'Summarize the overall testing outcome.', options: [] }
    ]
  },
  {
    stageName: 'Handover & Customer Briefing',
    questions: [
      { questionTitle: 'Customer demonstrated how to use?', answerType: 'Multiple Choice', required: true, description: 'Confirm the customer was walked through usage instructions.', options: ['Yes – Full demo done', 'Partial demo', 'Customer refused demo'] },
      { questionTitle: 'Warranty card / documents handed over?', answerType: 'Checkbox', required: true, description: 'Select all documents provided to customer.', options: ['Warranty card', 'User manual', 'Invoice copy', 'Service booklet'] },
      { questionTitle: 'Customer satisfaction rating', answerType: 'Dropdown Menu', required: true, description: 'Ask the customer to rate the installation experience.', options: ['⭐ Poor', '⭐⭐ Below Average', '⭐⭐⭐ Average', '⭐⭐⭐⭐ Good', '⭐⭐⭐⭐⭐ Excellent'] }
    ]
  }
];

// Generate a fresh stages array from the template
const buildDefaultStages = () => {
  return DEFAULT_STAGES.map((stageTemplate, idx) => ({
    id: 'stage_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substr(2, 6),
    stageName: stageTemplate.stageName,
    stageOrder: idx + 1,
    createdAt: new Date().toISOString(),
    questions: stageTemplate.questions.map((q, qIdx) => ({
      id: 'q_' + Date.now() + '_' + qIdx + '_' + Math.random().toString(36).substr(2, 6),
      questionTitle: q.questionTitle,
      description: q.description || '',
      answerType: q.answerType,
      required: q.required,
      options: q.options || [],
      answer: '',
      createdAt: new Date().toISOString()
    }))
  }));
};

// Clone stages from an existing product (reset all answers)
const cloneStagesFrom = (sourceStages) => {
  return (sourceStages || []).map((stage, idx) => ({
    ...stage,
    id: 'stage_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).substr(2, 6),
    stageOrder: idx + 1,
    createdAt: new Date().toISOString(),
    questions: (stage.questions || []).map((q, qIdx) => ({
      ...q,
      id: 'q_' + Date.now() + '_' + qIdx + '_' + Math.random().toString(36).substr(2, 6),
      answer: '', // reset answer for new product
      createdAt: new Date().toISOString()
    }))
  }));
};

const Products = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copyFromProductId, setCopyFromProductId] = useState('__default__'); // '__default__' = use default stages

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const categories = ['All', 'AC', 'TV', 'Refrigerator', 'Laptop', 'Mobile', 'Washing Machine'];

  const [formData, setFormData] = useState({
    productName: '',
    category: 'TV',
    brand: '',
    modelNumber: '',
    price: '',
    stock: '',
    description: '',
    status: 'In Stock'
  });
  const [imagesInput, setImagesInput] = useState('');
  const [editId, setEditId] = useState(null);

  // One-time migration: reassign any non-numeric Firestore IDs to clean sequential numbers
  const migrateProductIds = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'products'));
      const allDocs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

      // Separate docs that already have numeric IDs from those that don't
      const numericDocs = allDocs.filter(d => /^\d+$/.test(d.id));
      const nonNumericDocs = allDocs.filter(d => !/^\d+$/.test(d.id));

      if (nonNumericDocs.length === 0) return; // Nothing to migrate

      // Find the highest existing numeric ID to continue from
      const existingNumbers = numericDocs.map(d => parseInt(d.id, 10));
      let nextId = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1001;

      const batch = writeBatch(db);

      for (const prod of nonNumericDocs) {
        const newIdStr = String(nextId++);
        const { id: _oldId, ...data } = prod;

        // Create new document with numeric ID
        batch.set(doc(db, 'products', newIdStr), {
          ...data,
          migratedAt: serverTimestamp()
        });

        // Delete old document with random ID
        batch.delete(doc(db, 'products', prod.id));
      }

      await batch.commit();
      console.log(`✅ Migrated ${nonNumericDocs.length} product(s) to numeric IDs.`);
    } catch (err) {
      console.error('Migration error:', err);
    }
  };

  useEffect(() => {
    let unsub = null;

    const init = async () => {
      // Start listener immediately — don't wait for migration to show products
      unsub = onSnapshot(collection(db, 'products'), (snapshot) => {
        const list = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
        // Sort by numeric ID ascending
        list.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
        setProducts(list);
        setLoading(false);
      }, (error) => {
        console.error('Error loading products:', error);
        setLoading(false);
      });

      // Run migration in background after listener is set up
      await migrateProductIds();
    };

    init();

    // Cleanup: unsubscribe from Firestore listener on unmount
    return () => {
      if (unsub) unsub();
    };
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleOpenAdd = () => {
    setFormData({
      productName: '',
      category: 'TV',
      brand: '',
      modelNumber: '',
      price: '',
      stock: '',
      description: '',
      status: 'In Stock'
    });
    setImagesInput('');
    setEditId(null);
    setCopyFromProductId('__default__'); // reset to default stages
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prod) => {
    setFormData({
      productName: prod.productName || prod.name || '',
      category: prod.category || 'TV',
      brand: prod.brand || '',
      modelNumber: prod.modelNumber || '',
      price: prod.price ?? '',
      stock: prod.stock ?? '',
      description: prod.description || '',
      status: prod.status || 'In Stock'
    });
    setImagesInput(prod.images ? prod.images.join(', ') : (prod.image ? [prod.image].join(', ') : ''));
    setEditId(prod.id);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.productName || !formData.price || !formData.stock) {
      toast.error("Product Name, Price, and Stock are required");
      return;
    }

    const priceNum = parseFloat(formData.price);
    const stockNum = parseInt(formData.stock, 10);
    const productStatus = stockNum <= 0 ? 'Out of Stock' : stockNum <= 5 ? 'Low Stock' : 'In Stock';

    const imagesArray = imagesInput
      .split(',')
      .map(url => url.trim())
      .filter(url => url !== '');

    if (imagesArray.length === 0) {
      imagesArray.push('https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80');
    }

    const productData = {
      productName: formData.productName,
      category: formData.category,
      brand: formData.brand,
      modelNumber: formData.modelNumber,
      price: priceNum,
      stock: stockNum,
      description: formData.description,
      images: imagesArray,
      status: productStatus,
    };

    try {
      if (editId) {
        await updateDoc(doc(db, 'products', editId), {
          ...productData,
          updatedAt: serverTimestamp()
        });
        toast.success("Product updated successfully");
      } else {
        // Generate sequential numerical ID (e.g., 1001, 1002, 1003...)
        const numericIds = products
          .map(prod => parseInt(prod.id, 10))
          .filter(id => !isNaN(id));
        const nextId = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1001;
        const newIdString = String(nextId);

        // Determine which stages to assign
        let assignedStages;
        if (copyFromProductId === '__default__') {
          assignedStages = buildDefaultStages();
        } else {
          const sourceProduct = products.find(p => p.id === copyFromProductId);
          assignedStages = sourceProduct && sourceProduct.stages
            ? cloneStagesFrom(sourceProduct.stages)
            : buildDefaultStages();
        }

        await setDoc(doc(db, 'products', newIdString), {
          ...productData,
          stages: assignedStages,
          createdAt: serverTimestamp()
        });
        toast.success(`Product added with ID: ${newIdString} and ${assignedStages.length} stages assigned!`);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Error saving product");
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this product?")) {
      try {
        await deleteDoc(doc(db, 'products', id));
        toast.success("Product deleted successfully");
      } catch (err) {
        console.error(err);
        toast.error("Error deleting product");
      }
    }
  };

  const filteredProducts = products.filter(prod => {
    const name = prod.productName || prod.name || '';
    const brand = prod.brand || '';
    const idStr = prod.id || '';
    const matchesSearch =
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
      idStr.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || prod.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-8 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Products Catalog</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">Manage your electronics inventory.</p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-2xl font-bold transition-all shadow-sm shadow-blue-500/30 w-full sm:w-auto justify-center hover:shadow-md hover:shadow-blue-500/40 hover:-translate-y-0.5"
        >
          <Plus size={20} strokeWidth={2.5} />
          <span>Add Product</span>
        </button>
      </div>

      <div className="glass-card p-5">
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search products by name, brand, or unique ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all dark:text-white shadow-sm font-medium placeholder-slate-400"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-16 text-center glass-card">
            <div className="text-slate-400 dark:text-slate-500 text-4xl mb-3">⏳</div>
            <p className="text-slate-500 dark:text-slate-400 font-semibold">Loading products...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="col-span-full py-16 text-center glass-card">
            <div className="text-slate-300 dark:text-slate-600 text-5xl mb-3">🔍</div>
            <p className="text-slate-700 dark:text-slate-300 font-bold text-lg">No products found</p>
            <p className="text-slate-400 dark:text-slate-500 text-sm mt-1">Try a different name, brand, or ID</p>
          </div>
        ) : filteredProducts.map((product) => (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            key={product.id}
            className="glass-card overflow-hidden group"
          >
            <div className="relative h-48 overflow-hidden bg-gray-100 dark:bg-gray-800">
              <img
                src={product.images && product.images.length > 0 ? product.images[0] : (product.image || 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80')}
                alt={product.productName}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute top-3 right-3">
                <span className={`px-2.5 py-1 rounded-lg text-xs font-bold backdrop-blur-md shadow-sm ${product.stock > 5
                    ? 'bg-white/90 text-green-700 dark:bg-gray-900/90 dark:text-green-400'
                    : product.stock > 0
                      ? 'bg-white/90 text-amber-700 dark:bg-gray-900/90 dark:text-amber-400'
                      : 'bg-white/90 text-red-700 dark:bg-gray-900/90 dark:text-red-400'
                  }`}>
                  {product.status}
                </span>
              </div>
              <div className="absolute top-3 left-3">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-black/50 text-white backdrop-blur-md">
                  {product.category}
                </span>
              </div>
            </div>

            <div className="p-6">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">{product.brand}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-mono select-all font-semibold tracking-wide border border-slate-200/40 dark:border-slate-700/30" title="Product Unique ID">
                      ID: {product.id}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white line-clamp-1 tracking-tight" title={product.productName}>
                    {product.productName}
                  </h3>
                </div>
              </div>

              <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/60">
                <p className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  ₹{parseFloat(product.price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Stock: <span className="text-slate-900 dark:text-slate-200">{product.stock}</span>
                </div>
              </div>

              {/* Product Actions Bar inside the card body */}
              <div className="flex gap-2 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/60">
                <button
                  onClick={() => navigate(`/products/${product.id}`)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-blue-50 hover:bg-blue-100/70 dark:bg-blue-950/20 dark:hover:bg-blue-900/30 border border-blue-100 dark:border-blue-900/30 rounded-xl text-blue-600 dark:text-blue-400 text-xs font-bold transition-all duration-205 active:scale-95 shadow-sm select-none"
                  title="Manage Stages"
                >
                  <Layers size={14} className="shrink-0" />
                  <span>Stages</span>
                </button>
                <button
                  onClick={() => handleOpenEdit(product)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-50 hover:bg-slate-100/70 dark:bg-slate-800/50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white text-xs font-bold transition-all duration-205 active:scale-95 shadow-sm select-none"
                  title="Edit Product Details"
                >
                  <Edit2 size={14} className="shrink-0" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => handleDelete(product.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-red-50 hover:bg-red-100/70 dark:bg-red-950/20 dark:hover:bg-red-900/30 border border-red-100 dark:border-red-900/30 rounded-xl text-red-600 dark:text-red-400 text-xs font-bold transition-all duration-205 active:scale-95 shadow-sm select-none"
                  title="Delete Product"
                >
                  <Trash2 size={14} className="shrink-0" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </motion.div>
        ))}

        {!loading && filteredProducts.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-500 dark:text-gray-400 glass-card">
            <ImageIcon size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg font-medium">No products found</p>
            <p className="text-sm mt-1">Try adjusting your search or category filter</p>
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl relative z-10 border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col"
            >
              <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-hidden">
                <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800 shrink-0">
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                    {editId ? 'Edit Product' : 'Add New Product'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
                  {/* Image input url (or upload mock) */}
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Product Images (comma-separated URLs)</label>
                    <input
                      type="text"
                      name="images"
                      value={imagesInput}
                      onChange={(e) => setImagesInput(e.target.value)}
                      placeholder="e.g. https://image1.com, https://image2.com"
                      className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                    />
                  </div>

                  {/* Stage assignment (only for new products) */}
                  {!editId && (
                    <div className="space-y-1 p-4 bg-blue-50/60 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
                      <div className="flex items-center gap-2 mb-2">
                        <Layers size={14} className="text-blue-600 dark:text-blue-400" />
                        <label className="text-sm font-bold text-blue-700 dark:text-blue-300">Stage Assignment</label>
                        <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-[10px] font-extrabold rounded-md uppercase tracking-wider">Auto</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                        Choose which stage template to assign to this new product. Stages can be customized after adding.
                      </p>
                      <div className="relative">
                        <Copy size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <select
                          value={copyFromProductId}
                          onChange={e => setCopyFromProductId(e.target.value)}
                          className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all text-sm font-medium appearance-none cursor-pointer"
                        >
                          <option value="__default__">✦ Use Default Stages (4 standard stages)</option>
                          {products.filter(p => p.stages && p.stages.length > 0).map(p => (
                            <option key={p.id} value={p.id}>
                              Copy from: {p.productName} ({p.stages.length} stages)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1 md:col-span-2">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Product Name</label>
                      <input
                        type="text"
                        name="productName"
                        value={formData.productName}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Category</label>
                      <select
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all appearance-none"
                      >
                        {categories.filter(c => c !== 'All').map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Brand</label>
                      <input
                        type="text"
                        name="brand"
                        value={formData.brand}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Model Number</label>
                      <input
                        type="text"
                        name="modelNumber"
                        value={formData.modelNumber}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                      />
                    </div>


                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Price (₹)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        name="price"
                        value={formData.price}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setFormData(prev => ({ ...prev, price: val }));
                        }}
                        placeholder="e.g. 54999"
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Initial Stock</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        name="stock"
                        value={formData.stock}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setFormData(prev => ({ ...prev, stock: val }));
                        }}
                        placeholder="e.g. 50"
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                        required
                      />
                    </div>


                    <div className="space-y-1 md:col-span-2">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
                      <textarea
                        rows="4"
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all resize-none"
                      ></textarea>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/20 rounded-b-2xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 text-gray-600 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-colors shadow-sm shadow-blue-500/30"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Products;
