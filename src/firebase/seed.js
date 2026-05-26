import { db } from './config';
import { collection, doc, setDoc, getDocs, limit, query, serverTimestamp } from 'firebase/firestore';

export const seedDatabase = async () => {
  try {
    // Check if products collection has any documents
    const productsSnapshot = await getDocs(query(collection(db, 'products'), limit(1)));
    if (!productsSnapshot.empty) {
      console.log('Database already initialized.');
      return;
    }

    console.log('Initializing Firestore database collections...');

    // 1. Seed Admins collection
    await setDoc(doc(db, 'admins', 'default-admin-placeholder'), {
      email: 'admin@example.com',
      createdAt: serverTimestamp()
    });

    // 2. Seed Employees collection
    await setDoc(doc(db, 'employees', 'sample-employee-id'), {
      name: 'John Staff',
      email: 'john.staff@example.com',
      phone: '123-456-7890',
      role: 'Sales Manager',
      address: '123 Admin Lane',
      joiningDate: '2026-05-19',
      status: 'Active',
      createdAt: serverTimestamp()
    });

    // 3. Seed Customers collection
    await setDoc(doc(db, 'customers', 'sample-customer-id'), {
      name: 'Alice Customer',
      email: 'alice.cust@example.com',
      phone: '098-765-4321',
      address: '456 Client Boulevard',
      city: 'Chicago',
      status: 'Active',
      createdAt: serverTimestamp()
    });

    // 4. Seed Products collection
    await setDoc(doc(db, 'products', 'sample-product-id'), {
      productName: 'Smart AC 1.5 Ton',
      category: 'AC',
      brand: 'VoltFlow',
      modelNumber: 'VF-1500',
      price: 699.99,
      stock: 12,
      warranty: '1 Year',
      description: 'Energy-saving smart air conditioner with Wi-Fi control.',
      images: ['https://images.unsplash.com/photo-1585338107529-13afc5f02586?auto=format&fit=crop&w=800&q=80'],
      status: 'In Stock',
      createdAt: serverTimestamp()
    });

    console.log('Database initialized successfully with the requested structure!');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
};
