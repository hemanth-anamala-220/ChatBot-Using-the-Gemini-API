        class GeminiChatbot {
            constructor() {
                this.messages = [];
                this.isTyping = false;
                this.currentImage = null;
                this.initializeElements();
                this.attachEventListeners();
            }

            initializeElements() {
                this.chatMessages = document.getElementById('chatMessages');
                this.messageInput = document.getElementById('messageInput');
                this.sendButton = document.getElementById('sendButton');
                this.photoButton = document.getElementById('photoButton');
                this.fileInput = document.getElementById('fileInput');
                this.modelSelect = document.getElementById('modelSelect');
                this.apiKey = document.getElementById('apiKey');
                this.imagePreview = document.getElementById('imagePreview');
                this.previewImage = document.getElementById('previewImage');
                this.removeImage = document.getElementById('removeImage');
                this.modal = document.getElementById('imageModal');
                this.modalImage = document.getElementById('modalImage');
                this.closeModal = document.getElementsByClassName('close')[0];
                
                // Contact and Copyright modal elements
                this.contactBtn = document.getElementById('contactBtn');
                this.copyrightBtn = document.getElementById('copyrightBtn');
                this.footerContact = document.getElementById('footerContact');
                this.footerCopyright = document.getElementById('footerCopyright');
                this.contactModal = document.getElementById('contactModal');
                this.copyrightModal = document.getElementById('copyrightModal');
                this.contactClose = document.getElementById('contactClose');
                this.copyrightClose = document.getElementById('copyrightClose');
            }

            attachEventListeners() {
                this.sendButton.addEventListener('click', () => this.sendMessage());
                this.photoButton.addEventListener('click', () => this.fileInput.click());
                this.fileInput.addEventListener('change', (e) => this.handleImageUpload(e));
                this.removeImage.addEventListener('click', () => this.clearImage());
                
                this.messageInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        this.sendMessage();
                    }
                });

                // Auto-resize textarea
                this.messageInput.addEventListener('input', (e) => {
                    e.target.style.height = 'auto';
                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                });

                // Modal event listeners
                this.closeModal.addEventListener('click', () => {
                    this.modal.style.display = 'none';
                });

                // Contact and Copyright modal listeners
                this.contactBtn.addEventListener('click', () => {
                    this.contactModal.style.display = 'block';
                });

                this.copyrightBtn.addEventListener('click', () => {
                    this.copyrightModal.style.display = 'block';
                });

                this.footerContact.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.contactModal.style.display = 'block';
                });

                this.footerCopyright.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.copyrightModal.style.display = 'block';
                });

                this.contactClose.addEventListener('click', () => {
                    this.contactModal.style.display = 'none';
                });

                this.copyrightClose.addEventListener('click', () => {
                    this.copyrightModal.style.display = 'none';
                });

                window.addEventListener('click', (e) => {
                    if (e.target === this.modal) {
                        this.modal.style.display = 'none';
                    }
                    if (e.target === this.contactModal) {
                        this.contactModal.style.display = 'none';
                    }
                    if (e.target === this.copyrightModal) {
                        this.copyrightModal.style.display = 'none';
                    }
                });
            }

            handleImageUpload(event) {
                const file = event.target.files[0];
                if (file && file.type.startsWith('image/')) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        this.currentImage = {
                            data: e.target.result.split(',')[1], // Remove data:image/...;base64, prefix
                            mimeType: file.type,
                            name: file.name
                        };
                        this.previewImage.src = e.target.result;
                        this.imagePreview.style.display = 'flex';
                        this.messageInput.placeholder = 'Describe what you want to know about this image...';
                    };
                    reader.readAsDataURL(file);
                }
            }

            clearImage() {
                this.currentImage = null;
                this.imagePreview.style.display = 'none';
                this.fileInput.value = '';
                this.messageInput.placeholder = 'Type your message or upload an image...';
            }

            async sendMessage() {
                const message = this.messageInput.value.trim();
                
                // Allow sending with just an image and no text
                if ((!message && !this.currentImage) || this.isTyping) return;

                const selectedModel = this.modelSelect.value;
                const apiKey = this.apiKey.value.trim();

                if (!apiKey) {
                    this.showError('Please enter your API key');
                    return;
                }

                // Clear input and disable send button
                this.messageInput.value = '';
                this.messageInput.style.height = 'auto';
                this.sendButton.disabled = true;
                this.photoButton.disabled = true;

                // Add user message (with or without image)
                this.addMessage('user', message || 'Please analyze this image', this.currentImage);

                // Clear the image after adding to message
                const imageToSend = this.currentImage;
                this.clearImage();

                // Show typing indicator
                this.showTyping();

                try {
                    const response = await this.callGeminiAPI(selectedModel, apiKey, message || 'Please analyze this image and extract any text if present. If this is an anime image, describe the characters, style, and any notable details.', imageToSend);
                    this.hideTyping();
                    this.addMessage('bot', response);
                } catch (error) {
                    this.hideTyping();
                    this.showError(`Error: ${error.message}`);
                } finally {
                    this.sendButton.disabled = false;
                    this.photoButton.disabled = false;
                }
            }

            async callGeminiAPI(model, apiKey, message, image = null) {
                // Prepare the content parts
                const parts = [];
                
                if (image) {
                    parts.push({
                        inline_data: {
                            mime_type: image.mimeType,
                            data: image.data
                        }
                    });
                }
                
                if (message) {
                    parts.push({ text: message });
                }

                // Add message to conversation history
                this.messages.push({ 
                    role: 'user', 
                    content: message,
                    hasImage: !!image 
                });

                // Format messages for Gemini API
                const contents = [{
                    parts: parts,
                    role: 'user'
                }];

                // Add conversation history (text only for now)
                this.messages.slice(-10).forEach(msg => { // Keep last 10 messages
                    if (!msg.hasImage && msg.role !== this.messages[this.messages.length - 1].role) {
                        contents.unshift({
                            parts: [{ text: msg.content }],
                            role: msg.role === 'assistant' ? 'model' : 'user'
                        });
                    }
                });

                const requestBody = {
                    contents: contents,
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 2000,
                    }
                };

                const apiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
                const url = `${apiEndpoint}?key=${apiKey}`;

                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(requestBody)
                });

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                const assistantMessage = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sorry, I could not generate a response.';

                // Add assistant response to conversation history
                this.messages.push({ role: 'assistant', content: assistantMessage });

                return assistantMessage;
            }

            addMessage(sender, content, image = null) {
                const messageDiv = document.createElement('div');
                messageDiv.className = `message ${sender}`;

                const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                
                let imageHtml = '';
                if (image) {
                    const imageUrl = `data:${image.mimeType};base64,${image.data}`;
                    imageHtml = `<img src="${imageUrl}" class="message-image" alt="Uploaded image" onclick="this.parentNode.parentNode.parentNode.showImageModal('${imageUrl}')">`;
                }

                messageDiv.innerHTML = `
                    <div class="message-avatar">${sender === 'user' ? 'You' : '🤖'}</div>
                    <div class="message-content">
                        <div class="message-bubble">
                            ${imageHtml}
                            ${content ? this.formatMessage(content) : ''}
                        </div>
                        <div class="message-time">${currentTime}</div>
                    </div>
                `;

                // Add click event for images
                const imageElement = messageDiv.querySelector('.message-image');
                if (imageElement) {
                    imageElement.addEventListener('click', () => {
                        this.showImageModal(imageElement.src);
                    });
                }

                this.chatMessages.appendChild(messageDiv);
                this.scrollToBottom();
            }

            showImageModal(imageSrc) {
                this.modalImage.src = imageSrc;
                this.modal.style.display = 'block';
            }

            formatMessage(content) {
                // Enhanced formatting for better display
                return content
                    .replace(/\n/g, '<br>')
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/\*(.*?)\*/g, '<em>$1</em>')
                    .replace(/`(.*?)`/g, '<code style="background: #f0f0f0; padding: 2px 4px; border-radius: 3px;">$1</code>');
            }

            showTyping() {
                this.isTyping = true;
                const typingDiv = document.createElement('div');
                typingDiv.className = 'typing-indicator';
                typingDiv.id = 'typing-indicator';

                typingDiv.innerHTML = `
                    <div class="message-avatar">🤖</div>
                    <div class="typing-bubble">
                        <span>Gemini is analyzing</span>
                        <div class="typing-dots">
                            <div class="typing-dot"></div>
                            <div class="typing-dot"></div>
                            <div class="typing-dot"></div>
                        </div>
                    </div>
                `;

                this.chatMessages.appendChild(typingDiv);
                this.scrollToBottom();
            }

            hideTyping() {
                this.isTyping = false;
                const typingIndicator = document.getElementById('typing-indicator');
                if (typingIndicator) {
                    typingIndicator.remove();
                }
            }

            showError(message) {
                const errorDiv = document.createElement('div');
                errorDiv.className = 'error-message';
                errorDiv.textContent = message;
                this.chatMessages.appendChild(errorDiv);
                this.scrollToBottom();

                // Auto-remove error after 5 seconds
                setTimeout(() => {
                    if (errorDiv.parentNode) {
                        errorDiv.remove();
                    }
                }, 5000);
            }

            scrollToBottom() {
                this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
            }
        }

        // Initialize the chatbot when the page loads
        document.addEventListener('DOMContentLoaded', () => {
            new GeminiChatbot();
        });