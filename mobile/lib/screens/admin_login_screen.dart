import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../api/token_store.dart';
import 'admin_screen.dart';

class AdminLoginScreen extends StatefulWidget {
  const AdminLoginScreen({super.key});

  @override
  State<AdminLoginScreen> createState() => _AdminLoginScreenState();
}

class _AdminLoginScreenState extends State<AdminLoginScreen> {
  final _api = ApiClient();
  final _controller = TextEditingController();
  bool _checking = false;
  String? _error;
  bool _obscure = true;

  @override
  void initState() {
    super.initState();
    _tryAutoLogin();
  }

  Future<void> _tryAutoLogin() async {
    final saved = await TokenStore.read();
    if (saved == null || saved.isEmpty) return;
    if (!mounted) return;
    // Don't verify automatically — just hop into admin; AdminScreen will
    // surface 401s on actual writes. This avoids burning a network call
    // on every cold open.
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => AdminScreen(token: saved)),
    );
  }

  Future<void> _submit() async {
    final t = _controller.text.trim();
    if (t.isEmpty) return;
    setState(() {
      _checking = true;
      _error = null;
    });
    try {
      final ok = await _api.verifyAdminToken(t);
      if (!mounted) return;
      if (!ok) {
        setState(() {
          _checking = false;
          _error = 'Token rejected by server (401).';
        });
        return;
      }
      await TokenStore.write(t);
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => AdminScreen(token: t)),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _checking = false;
        _error = '$e';
      });
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Admin sign-in')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: _controller,
              obscureText: _obscure,
              autofocus: true,
              decoration: InputDecoration(
                labelText: 'Admin token',
                hintText: 'paste ADMIN_TOKEN',
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(
                  icon: Icon(_obscure ? Icons.visibility : Icons.visibility_off),
                  onPressed: () => setState(() => _obscure = !_obscure),
                ),
              ),
              onSubmitted: (_) => _submit(),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: Colors.redAccent)),
            ],
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _checking ? null : _submit,
              child: _checking
                  ? const SizedBox(
                      height: 18,
                      width: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Continue'),
            ),
            const SizedBox(height: 12),
            const Text(
              'Stored securely on this device. Anyone with this token can upload '
              'or delete products — keep it private.',
              style: TextStyle(color: Colors.black54, fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }
}
