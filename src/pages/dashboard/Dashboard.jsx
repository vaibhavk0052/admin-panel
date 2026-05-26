import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Users, UserSquare2, Package } from 'lucide-react';
import { db } from '../../firebase/config';
import { collection, onSnapshot } from 'firebase/firestore';

const StatCard = ({ title, value, icon: Icon, color, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.4 }}
    className="glass-card p-7 border-l-4 relative overflow-hidden"
    style={{ borderLeftColor: color }}
  >
    <div className="absolute -right-6 -top-6 opacity-[0.03] dark:opacity-[0.05] pointer-events-none transition-transform duration-500 group-hover:scale-110">
      <Icon size={140} />
    </div>
    <div className="flex items-center justify-between relative z-10">
      <div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-widest">{title}</p>
        <h3 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{value}</h3>
      </div>
      <div 
        className="w-14 h-14 rounded-2xl flex items-center justify-center bg-opacity-10 dark:bg-opacity-20 shadow-sm border border-white/50 dark:border-white/5"
        style={{ backgroundColor: `${color}15`, color: color }}
      >
        <Icon size={26} strokeWidth={2.5} />
      </div>
    </div>
  </motion.div>
);

const Dashboard = () => {
  const [counts, setCounts] = useState({ employees: 0, customers: 0, products: 0 });

  useEffect(() => {
    // 1. Employees Snapshot
    const unsubEmployees = onSnapshot(collection(db, 'employees'), (snapshot) => {
      setCounts(prev => ({ ...prev, employees: snapshot.size }));
    });

    // 2. Customers Snapshot
    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      setCounts(prev => ({ ...prev, customers: snapshot.size }));
    });

    // 3. Products Snapshot
    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      setCounts(prev => ({ ...prev, products: snapshot.size }));
    });

    return () => {
      unsubEmployees();
      unsubCustomers();
      unsubProducts();
    };
  }, []);

  return (
    <div className="space-y-8 max-w-[1400px] mx-auto">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Dashboard Overview</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">Welcome back to your administration panel.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Total Employees" value={counts.employees} icon={UserSquare2} color="#3b82f6" delay={0.1} />
        <StatCard title="Total Customers" value={counts.customers} icon={Users} color="#8b5cf6" delay={0.2} />
        <StatCard title="Total Products" value={counts.products} icon={Package} color="#10b981" delay={0.3} />
      </div>
    </div>
  );
};

export default Dashboard;
