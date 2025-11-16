import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";

export default function Profile() {
  const navigate = useNavigate();
  const stored = JSON.parse(localStorage.getItem("user") || "{}");
  const [user, setUser] = useState(stored || {});
  const [editing, setEditing] = useState(false);
  const [address, setAddress] = useState(user.address || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    try {
      setSaving(true);
      const updated = { ...user };
      
      // Prepare update data
      const updateData = {};
      if (address && address.trim().length > 0) {
        updateData.address = address.trim();
        updated.address = address.trim();
      } else {
        delete updated.address;
        updateData.address = '';
      }
      
      if (phone && phone.trim().length > 0) {
        updateData.phone = phone.trim();
        updated.phone = phone.trim();
      } else {
        delete updated.phone;
        updateData.phone = '';
      }

      // Call backend API to update profile
      const response = await API.put("/auth/profile", updateData);
      
      // Update localStorage with new data
      localStorage.setItem("user", JSON.stringify(updated));
      setUser(updated);
      setEditing(false);
      alert("Profile updated successfully!");
    } catch (err) {
      console.error("Error updating profile:", err);
      alert("Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate('/login');
  };

  return (
    <main style={{ padding: 20 }}>
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ color: '#8b1533', margin: 0 }}>👤 Profile</h2>
        <div style={{ color: '#6b6b6b', marginTop: 6 }}>Your personal details and default settings</div>
      </div>

      <div style={{ maxWidth: 720 }}>
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ padding: 18, backgroundColor: '#fff', borderRadius: 10, border: '1px solid #f1e6e9' }}>
            <div style={{ fontSize: 13, color: '#6b6b6b', marginBottom: 6 }}>Full name</div>
            <div style={{ fontWeight: 700, fontSize: 20 }}>{user.name || '—'}</div>
            <div style={{ fontSize: 13, color: '#6b6b6b', marginTop: 10 }}>Email</div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{user.email || '—'}</div>
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 13, color: '#6b6b6b' }}>Mobile</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{user.phone || 'Not set'}</div>
            </div>
          </div>

          <div style={{ padding: 16, backgroundColor: '#f8feff', borderRadius: 8, border: '1px solid #d9f0ff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#004085' }}>📍 Default Delivery Address</div>
                <div style={{ marginTop: 8, color: '#0c5460' }}>{user.address || 'Not set'}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn" onClick={() => { setEditing(true); setAddress(user.address || ''); setPhone(user.phone || ''); }} style={{ fontSize: 13, padding: '6px 12px' }}>Edit</button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => navigate('/my-orders')} style={{ backgroundColor: '#8b1533', color: '#fff', padding: '8px 12px' }}>My Orders</button>
            <button className="btn" onClick={handleLogout} style={{ padding: '8px 12px' }}>Logout</button>
          </div>
        </div>
      </div>

      {editing && (
        <div style={{ position: 'fixed', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ width: 560, background: '#fff', padding: 22, borderRadius: 10, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ marginTop: 0, color: '#8b1533' }}>Edit Profile</h3>
              <button onClick={() => setEditing(false)} disabled={saving} style={{ background: 'transparent', border: 'none', fontSize: 20, color: '#8b1533', cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.5 : 1 }}>×</button>
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ display: 'block', fontSize: 13, color: '#6b6b6b', marginBottom: 6 }}>Delivery Address</label>
              <textarea value={address} onChange={e => setAddress(e.target.value)} rows={4} disabled={saving} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #d9f0ff', background: '#f8feff', opacity: saving ? 0.6 : 1, cursor: saving ? 'not-allowed' : 'text' }} placeholder="House no., street, area, city, postal code" />
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={{ display: 'block', fontSize: 13, color: '#6b6b6b', marginBottom: 6 }}>Mobile Number</label>
              <input value={phone} onChange={e => setPhone(e.target.value)} disabled={saving} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', opacity: saving ? 0.6 : 1, cursor: saving ? 'not-allowed' : 'text' }} placeholder="e.g., +91-98765-43210" />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setEditing(false)} disabled={saving} style={{ padding: '8px 12px', opacity: saving ? 0.5 : 1, cursor: saving ? 'not-allowed' : 'pointer' }}>Cancel</button>
              <button className="btn" onClick={handleSave} disabled={saving} style={{ backgroundColor: '#8b1533', color: '#fff', padding: '8px 12px', opacity: saving ? 0.5 : 1, cursor: saving ? 'not-allowed' : 'pointer' }}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
