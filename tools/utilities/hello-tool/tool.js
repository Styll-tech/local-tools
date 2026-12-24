export default {
  id: 'hello-tool',
  name: 'Hello Tool',
  category: 'utilities',
  description: 'Sample tool verifying the app shell, router, and theme.',
  keywords: ['hello', 'test', 'sample'],
  icon: 'Hi',
  render(container) {
    const form = document.createElement('form');
    form.className = 'stack';
    form.noValidate = true;

    const field = document.createElement('div');
    field.className = 'field';

    const label = document.createElement('label');
    label.className = 'field-label';
    label.htmlFor = 'hello-name-input';
    label.textContent = 'Your name';

    const input = document.createElement('input');
    input.id = 'hello-name-input';
    input.type = 'text';
    input.className = 'input';
    input.placeholder = 'Enter a name to test...';
    input.autocomplete = 'off';

    field.append(label, input);

    const actions = document.createElement('div');
    actions.className = 'row';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn-primary';
    submitBtn.textContent = 'Say Hello';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-secondary';
    clearBtn.textContent = 'Clear';

    actions.append(submitBtn, clearBtn);

    const output = document.createElement('div');
    output.className = 'alert';
    output.setAttribute('role', 'status');
    output.textContent = 'Ready. Enter a name above and click Say Hello.';

    function handleSubmit(event) {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) {
        output.className = 'alert alert-error';
        output.textContent = 'Please enter a name before greeting.';
        input.focus();
        return;
      }
      output.className = 'alert alert-success';
      output.textContent = `Hello, ${value}! Everything runs locally in your browser.`;
    }

    function handleClear() {
      input.value = '';
      output.className = 'alert';
      output.textContent = 'Ready. Enter a name above and click Say Hello.';
      input.focus();
    }

    form.addEventListener('submit', handleSubmit);
    clearBtn.addEventListener('click', handleClear);

    form.append(field, actions);
    container.replaceChildren(form, output);

    return () => {
      form.removeEventListener('submit', handleSubmit);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
